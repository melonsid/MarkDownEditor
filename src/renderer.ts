import { ipcRenderer } from 'electron';
import MarkdownIt from 'markdown-it';
import hljs from 'highlight.js';
import { EditorView, basicSetup } from 'codemirror';
import { markdown, markdownLanguage } from '@codemirror/lang-markdown';
import { oneDark } from '@codemirror/theme-one-dark';
import { keymap } from '@codemirror/view';
import { indentWithTab } from '@codemirror/commands';
import { history, historyKeymap, undo, redo } from '@codemirror/commands';

console.log('=== Renderer Process Starting ===');

// 初始化 Markdown 解析器
const md = new MarkdownIt({
  html: true,
  linkify: true,
  typographer: true,
  highlight: function (str: string, lang: string): string {
    if (lang && hljs.getLanguage(lang)) {
      try {
        return '<pre class="hljs"><code>' +
          hljs.highlight(str, { language: lang, ignoreIllegals: true }).value +
          '</code></pre>';
      } catch (__) {}
    }
    return '<pre class="hljs"><code>' + md.utils.escapeHtml(str) + '</code></pre>';
  }
});

// 文件历史记录
interface FileRecord {
  path: string;
  name: string;
  size: number;
  modifiedTime: number;
  lastOpenedTime: number;
}

let currentFilePath: string | null = null;
let currentFolderPath: string | null = null;
let fileHistory: FileRecord[] = [];
let contextMenuTarget: FileRecord | null = null;
let editorView: EditorView | null = null;
let originalContent: string = '';
let isSaved: boolean = true;
let autoSaveTimer: NodeJS.Timeout | null = null;
let isEditMode: boolean = false;
let isFullscreen: boolean = false;

// DOM 元素
const markdownContent = document.getElementById('markdown-content')!;
const previewContent = document.getElementById('preview-content')!;
const btnOpen = document.getElementById('btn-open')!;
const btnSave = document.getElementById('btn-save')!;
const btnTheme = document.getElementById('btn-theme')!;
const btnOpenFolder = document.getElementById('btn-open-folder')!;
const btnMode = document.getElementById('btn-mode')!;
const btnFullscreen = document.getElementById('btn-fullscreen')!;
const fullscreenToolbar = document.getElementById('fullscreen-toolbar')!;
const toolbarIcon = document.querySelector('.fullscreen-toolbar-icon')!;
const toolbarContent = document.querySelector('.fullscreen-toolbar-content')!;
const fsBtnOpen = document.getElementById('fs-btn-open')!;
const fsBtnSave = document.getElementById('fs-btn-save')!;
const fsBtnMode = document.getElementById('fs-btn-mode')!;
const fsBtnFullscreen = document.getElementById('fs-btn-fullscreen')!;
const fsBtnTheme = document.getElementById('fs-btn-theme')!;
const fsEditorToolbar = document.getElementById('fs-editor-toolbar')!;
const fileTree = document.getElementById('file-tree')!;
const contextMenu = document.getElementById('context-menu')! as HTMLElement;
const editorToolbar = document.getElementById('editor-toolbar')!;
const editorContainer = document.getElementById('editor-container')!;
const previewMode = document.getElementById('preview-mode')!;
const editMode = document.getElementById('edit-mode')!;
const unsavedDialog = document.getElementById('unsaved-dialog')!;
const contentWrapper = document.querySelector('.content-wrapper')! as HTMLElement;
const mainContent = document.querySelector('.main-content')! as HTMLElement;

console.log('DOM elements loaded');

// 渲染 Markdown 内容
function renderMarkdown(content: string): void {
  const html = md.render(content);
  if (isEditMode) {
    previewContent.innerHTML = html;
  } else {
    markdownContent.innerHTML = html;
  }
}

// 格式化文件大小
function formatFileSize(bytes: number): string {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}

// 格式化时间
function formatTime(timestamp: number): { absolute: string; relative: string } {
  const date = new Date(timestamp);
  const now = new Date();
  const diff = now.getTime() - timestamp;
  
  const absolute = date.toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  });
  
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);
  
  let relative = '';
  if (minutes < 1) relative = '刚刚';
  else if (minutes < 60) relative = `${minutes}分钟前`;
  else if (hours < 24) relative = `${hours}小时前`;
  else if (days < 30) relative = `${days}天前`;
  else relative = absolute;
  
  return { absolute, relative };
}

// 加载文件历史
function loadFileHistory(): void {
  const saved = localStorage.getItem('fileHistory');
  if (saved) {
    fileHistory = JSON.parse(saved);
    renderFileList();
  }
}

// 保存文件历史
function saveFileHistory(): void {
  localStorage.setItem('fileHistory', JSON.stringify(fileHistory));
}

// 添加文件到历史记录
function addToHistory(filePath: string, name: string, size: number, modifiedTime: number): void {
  fileHistory = fileHistory.filter(f => f.path !== filePath);
  
  fileHistory.unshift({
    path: filePath,
    name,
    size,
    modifiedTime,
    lastOpenedTime: Date.now()
  });
  
  if (fileHistory.length > 20) {
    fileHistory = fileHistory.slice(0, 20);
  }
  
  saveFileHistory();
  renderFileList();
}

// 从文件路径中获取文件名
function getFileName(filePath: string): string {
  return filePath.split('/').pop() || filePath.split('\\').pop() || filePath;
}

// 渲染文件列表
function renderFileList(): void {
  fileTree.innerHTML = '';
  
  if (fileHistory.length === 0) {
    fileTree.innerHTML = '<div style="padding: 20px; text-align: center; color: #6a737d; font-size: 13px;">暂无文件</div>';
    return;
  }
  
  fileHistory.forEach((file, index) => {
    const fileItem = document.createElement('div');
    const isUnsaved = !isSaved && currentFilePath === file.path;
    fileItem.className = 'file-item' + (currentFilePath === file.path ? ' active' : '') + (isUnsaved ? ' unsaved' : '');
    fileItem.dataset.path = file.path;
    fileItem.dataset.index = index.toString();
    
    const timeInfo = formatTime(file.modifiedTime);
    
    fileItem.innerHTML = `
      <div class="file-item-header">
        <span class="file-item-icon">📄</span>
        <span class="file-item-name" title="${file.name}">${file.name}</span>
      </div>
      <div class="file-item-meta">
        <div title="${timeInfo.absolute}">${timeInfo.relative}</div>
        <div>${formatFileSize(file.size)}</div>
      </div>
    `;
    
    fileItem.addEventListener('click', () => {
      if (!isSaved && currentFilePath !== file.path) {
        showUnsavedDialog(() => {
          loadFile(file.path);
        });
      } else {
        loadFile(file.path);
      }
    });
    
    fileItem.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      showContextMenu(e.clientX, e.clientY, file);
    });
    
    fileTree.appendChild(fileItem);
  });
}

// 显示右键菜单
function showContextMenu(x: number, y: number, file: FileRecord): void {
  contextMenuTarget = file;
  
  const menuWidth = 150;
  const menuHeight = 120;
  
  if (x + menuWidth > window.innerWidth) {
    x = window.innerWidth - menuWidth - 10;
  }
  if (y + menuHeight > window.innerHeight) {
    y = window.innerHeight - menuHeight - 10;
  }
  
  contextMenu.style.left = x + 'px';
  contextMenu.style.top = y + 'px';
  contextMenu.style.display = 'block';
}

// 隐藏右键菜单
function hideContextMenu(): void {
  contextMenu.style.display = 'none';
  contextMenuTarget = null;
}

// 初始化编辑器
function initEditor(content: string): void {
  if (editorView) {
    editorView.destroy();
  }
  
  const theme = localStorage.getItem('theme') || 'light';
  const extensions = [
    basicSetup,
    markdown({ base: markdownLanguage }),
    history(),
    keymap.of([indentWithTab, ...historyKeymap]),
    EditorView.lineWrapping,
    EditorView.theme({
      '&': { height: '100%' },
      '.cm-scroller': { overflow: 'auto' },
      '.cm-content': { 
        fontFamily: 'Monaco, Menlo, "Ubuntu Mono", monospace',
        fontSize: '14px'
      }
    }),
    EditorView.updateListener.of((update) => {
      if (update.docChanged) {
        const newContent = update.state.doc.toString();
        onContentChanged(newContent);
      }
    })
  ];
  
  if (theme === 'dark') {
    extensions.push(oneDark);
  }
  
  editorView = new EditorView({
    doc: content,
    extensions,
    parent: document.getElementById('editor')!
  });
  
  originalContent = content;
  updateSavedState(true);
}

// 内容改变处理
function onContentChanged(newContent: string): void {
  renderMarkdown(newContent);
  
  const changed = newContent !== originalContent;
  updateSavedState(!changed);
  
  // 自动保存
  if (autoSaveTimer) {
    clearTimeout(autoSaveTimer);
  }
  
  if (changed && currentFilePath) {
    autoSaveTimer = setTimeout(() => {
      saveFile(currentFilePath!, newContent, true);
    }, 2000);
  }
}

// 更新保存状态
function updateSavedState(saved: boolean): void {
  isSaved = saved;
  
  if (saved) {
    btnSave.classList.remove('unsaved');
    btnSave.textContent = '💾 保存';
  } else {
    btnSave.classList.add('unsaved');
    btnSave.textContent = '💾 未保存';
  }
  
  renderFileList();
}

// 保存文件
async function saveFile(filePath: string, content?: string, isAutoSave: boolean = false): Promise<void> {
  if (!content && editorView) {
    content = editorView.state.doc.toString();
  }
  
  if (!content) return;
  
  try {
    const result = await ipcRenderer.invoke('save-file', filePath, content);
    
    if (result.success) {
      originalContent = content;
      updateSavedState(true);
      
      if (!isAutoSave) {
        // 更新文件信息
        const info = await ipcRenderer.invoke('get-file-info', filePath);
        if (info.success) {
          const index = fileHistory.findIndex(f => f.path === filePath);
          if (index !== -1) {
            fileHistory[index].size = info.info.size;
            fileHistory[index].modifiedTime = info.info.modifiedTime;
            saveFileHistory();
            renderFileList();
          }
        }
      }
    } else {
      alert('保存失败：' + result.error);
    }
  } catch (error) {
    console.error('Save error:', error);
    alert('保存失败');
  }
}

// 加载文件
async function loadFile(filePath: string): Promise<void> {
  console.log('Loading file:', filePath);
  try {
    const result = await ipcRenderer.invoke('read-file', filePath);
    
    if (result.success) {
      currentFilePath = filePath;
      originalContent = result.content;
      
      if (isEditMode) {
        initEditor(result.content);
      }
      
      renderMarkdown(result.content);
      document.title = `Markdown Reader - ${getFileName(filePath)}`;
      
      const info = await ipcRenderer.invoke('get-file-info', filePath);
      if (info.success) {
        addToHistory(filePath, getFileName(filePath), info.info.size, info.info.modifiedTime);
      }
      
      updateSavedState(true);
    } else {
      alert('无法打开文件：' + result.error);
    }
  } catch (error) {
    console.error('Failed to load file:', error);
    alert('无法打开文件：' + filePath);
  }
}

// 打开文件对话框
async function openFileDialog(): Promise<void> {
  console.log('Opening file dialog...');
  try {
    const result = await ipcRenderer.invoke('open-file-dialog');
    
    if (!result.canceled && result.filePaths.length > 0) {
      if (!isSaved && currentFilePath) {
        showUnsavedDialog(() => {
          loadFile(result.filePaths[0]);
        });
      } else {
        await loadFile(result.filePaths[0]);
      }
    }
  } catch (error) {
    console.error('Dialog error:', error);
  }
}

// 打开文件夹对话框
async function openFolderDialog(): Promise<void> {
  console.log('Opening folder dialog...');
  try {
    const result = await ipcRenderer.invoke('open-folder-dialog');
    
    if (!result.canceled && result.filePaths.length > 0) {
      const selectedFolderPath = result.filePaths[0];
      currentFolderPath = selectedFolderPath;
      localStorage.setItem('lastFolder', selectedFolderPath);
      await loadFolderFiles(selectedFolderPath);
    }
  } catch (error) {
    console.error('Folder dialog error:', error);
  }
}

// 加载文件夹中的文件
async function loadFolderFiles(folderPath: string): Promise<void> {
  console.log('Loading folder:', folderPath);
  try {
    const result = await ipcReader.invoke('read-folder', folderPath);
    
    if (result.success) {
      fileHistory = [];
      
      result.files.forEach((file: any) => {
        fileHistory.push({
          path: file.path,
          name: file.name,
          size: file.size,
          modifiedTime: file.modifiedTime,
          lastOpenedTime: Date.now()
        });
      });
      
      fileHistory.sort((a, b) => b.modifiedTime - a.modifiedTime);
      
      renderFileList();
    } else {
      alert('无法读取文件夹：' + result.error);
    }
  } catch (error) {
    console.error('Load folder error:', error);
  }
}

// 重命名文件
async function renameFile(file: FileRecord): Promise<void> {
  const fileItem = document.querySelector(`[data-path="${file.path}"]`) as HTMLElement;
  if (!fileItem) return;
  
  const nameElement = fileItem.querySelector('.file-item-name') as HTMLElement;
  const oldName = file.name;
  
  const input = document.createElement('input');
  input.type = 'text';
  input.className = 'rename-input';
  input.value = oldName;
  
  nameElement.replaceWith(input);
  input.focus();
  input.select();
  
  const doRename = async () => {
    const newName = input.value.trim();
    
    if (newName && newName !== oldName) {
      const result = await ipcRenderer.invoke('rename-file', file.path, newName);
      
      if (result.success) {
        const index = fileHistory.findIndex(f => f.path === file.path);
        if (index !== -1) {
          fileHistory[index].path = result.newPath;
          fileHistory[index].name = newName;
          saveFileHistory();
        }
        
        if (currentFilePath === file.path) {
          currentFilePath = result.newPath;
        }
        
        renderFileList();
      } else {
        alert('重命名失败：' + result.error);
        renderFileList();
      }
    } else {
      renderFileList();
    }
  };
  
  input.addEventListener('blur', doRename);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      input.blur();
    } else if (e.key === 'Escape') {
      renderFileList();
    }
  });
}

// 删除文件
async function deleteFile(file: FileRecord): Promise<void> {
  if (!confirm(`确定要删除文件 "${file.name}" 吗？\n\n此操作不可撤销。`)) {
    return;
  }
  
  try {
    const result = await ipcRenderer.invoke('delete-file', file.path);
    
    if (result.success) {
      fileHistory = fileHistory.filter(f => f.path !== file.path);
      saveFileHistory();
      renderFileList();
      
      if (currentFilePath === file.path) {
        currentFilePath = null;
        markdownContent.innerHTML = '<div style="text-align: center; padding: 40px; color: #6a737d;">文件已删除</div>';
        document.title = 'Markdown Reader';
      }
    } else {
      alert('删除失败：' + result.error);
    }
  } catch (error) {
    console.error('Delete error:', error);
    alert('删除失败');
  }
}

// 切换主题
function toggleTheme(): void {
  const currentTheme = document.documentElement.getAttribute('data-theme');
  const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', newTheme);
  btnTheme.textContent = newTheme === 'dark' ? '☀️ 主题' : '🌙 主题';
  localStorage.setItem('theme', newTheme);
  
  // 如果编辑器已初始化，需要重新创建以应用主题
  if (editorView && currentFilePath) {
    const content = editorView.state.doc.toString();
    initEditor(content);
  }
}

// 加载保存的主题
function loadSavedTheme(): void {
  const savedTheme = localStorage.getItem('theme') || 'light';
  document.documentElement.setAttribute('data-theme', savedTheme);
  btnTheme.textContent = savedTheme === 'dark' ? '☀️ 主题' : '🌙 主题';
}

// 加载上次打开的文件夹
async function loadLastFolder(): Promise<void> {
  const lastFolder = localStorage.getItem('lastFolder');
  if (lastFolder) {
    try {
      await loadFolderFiles(lastFolder);
    } catch (error) {
      console.error('Failed to load last folder:', error);
    }
  }
}

// 切换编辑模式
function toggleEditMode(): void {
  isEditMode = !isEditMode;
  
  if (isEditMode) {
    previewMode.style.display = 'none';
    editMode.style.display = 'flex';
    editMode.className = 'view-mode edit-mode-split';
    editorToolbar.style.display = 'flex';
    
    // 如果有当前文件，初始化编辑器
    if (currentFilePath && !editorView) {
      ipcRenderer.invoke('read-file', currentFilePath).then(result => {
        if (result.success) {
          initEditor(result.content);
        }
      });
    }
  } else {
    previewMode.style.display = 'block';
    editMode.style.display = 'none';
    editorToolbar.style.display = 'none';
    
    // 如果有当前文件，渲染预览
    if (currentFilePath) {
      ipcRenderer.invoke('read-file', currentFilePath).then(result => {
        if (result.success) {
          renderMarkdown(result.content);
        }
      });
    }
  }
}


// 全屏编辑
function toggleFullscreen(): void {
  isFullscreen = !isFullscreen;
  
  if (isFullscreen) {
    // 显示悬浮工具栏
    fullscreenToolbar.style.display = 'flex';
    
    // 同步编辑模式状态
    if (isEditMode) {
      fsEditorToolbar.style.display = 'flex';
    } else {
      fsEditorToolbar.style.display = 'none';
    }
    
    btnFullscreen.textContent = '⛶ 退出全屏';
    fsBtnFullscreen.textContent = '⛶ 退出全屏';
    
    // 进入全屏模式
    mainContent.style.position = 'fixed';
    mainContent.style.top = '0';
    mainContent.style.left = '0';
    mainContent.style.right = '0';
    mainContent.style.bottom = '0';
    mainContent.style.zIndex = '4000';
    mainContent.style.width = '100%';
    mainContent.style.height = '100%';
    mainContent.style.background = 'var(--bg-color)';
    
    // 隐藏侧边栏
    const sidebar = document.querySelector('.sidebar')! as HTMLElement;
    sidebar.style.display = 'none';
  } else {
    // 隐藏悬浮工具栏
    fullscreenToolbar.style.display = 'none';
    
    btnFullscreen.textContent = '⛶ 全屏编辑';
    fsBtnFullscreen.textContent = '⛶ 全屏编辑';
    
    // 退出全屏模式
    mainContent.style.position = '';
    mainContent.style.top = '';
    mainContent.style.left = '';
    mainContent.style.right = '';
    mainContent.style.bottom = '';
    mainContent.style.zIndex = '';
    mainContent.style.width = '';
    mainContent.style.height = '';
    mainContent.style.background = '';
    
    // 恢复侧边栏
    const sidebar = document.querySelector('.sidebar')! as HTMLElement;
    sidebar.style.display = '';
  }
}

// 显示未保存对话框
function showUnsavedDialog(callback: () => void): void {
  unsavedDialog.style.display = 'flex';
  
  const dialogSave = document.getElementById('dialog-save')!;
  const dialogDiscard = document.getElementById('dialog-discard')!;
  const dialogCancel = document.getElementById('dialog-cancel')!;
  
  const handleSave = async () => {
    if (currentFilePath) {
      await saveFile(currentFilePath);
    }
    unsavedDialog.style.display = 'none';
    callback();
    cleanup();
  };
  
  const handleDiscard = () => {
    unsavedDialog.style.display = 'none';
    callback();
    cleanup();
  };
  
  const handleCancel = () => {
    unsavedDialog.style.display = 'none';
    cleanup();
  };
  
  const cleanup = () => {
    dialogSave.removeEventListener('click', handleSave);
    dialogDiscard.removeEventListener('click', handleDiscard);
    dialogCancel.removeEventListener('click', handleCancel);
  };
  
  dialogSave.addEventListener('click', handleSave);
  dialogDiscard.addEventListener('click', handleDiscard);
  dialogCancel.addEventListener('click', handleCancel);
}

// 编辑器工具栏操作
function executeEditorAction(action: string): void {
  if (!editorView) return;
  
  const { state } = editorView;
  const { from, to } = state.selection.main;
  const selectedText = state.doc.sliceString(from, to);
  
  let insert = '';
  let cursorOffset = 0;
  
  switch (action) {
    case 'bold':
      insert = `**${selectedText || '粗体文本'}**`;
      cursorOffset = selectedText ? insert.length : 2;
      break;
    case 'italic':
      insert = `*${selectedText || '斜体文本'}*`;
      cursorOffset = selectedText ? insert.length : 1;
      break;
    case 'strike':
      insert = `~~${selectedText || '删除线'}~~`;
      cursorOffset = selectedText ? insert.length : 2;
      break;
    case 'h1':
      insert = `# ${selectedText || '一级标题'}`;
      cursorOffset = insert.length;
      break;
    case 'h2':
      insert = `## ${selectedText || '二级标题'}`;
      cursorOffset = insert.length;
      break;
    case 'h3':
      insert = `### ${selectedText || '三级标题'}`;
      cursorOffset = insert.length;
      break;
    case 'link':
      insert = `[${selectedText || '链接文本'}](URL)`;
      cursorOffset = selectedText ? insert.length - 4 : 1;
      break;
    case 'image':
      insert = `![${selectedText || '图片描述'}](IMAGE_URL)`;
      cursorOffset = selectedText ? insert.length - 10 : 2;
      break;
    case 'code':
      insert = selectedText.includes('\n') ? 
        `\`\`\`\n${selectedText || '代码'}\n\`\`\`` : 
        `\`${selectedText || '代码'}\``;
      cursorOffset = insert.length;
      break;
    case 'quote':
      insert = `> ${selectedText || '引用文本'}`;
      cursorOffset = insert.length;
      break;
    case 'list':
      insert = `- ${selectedText || '列表项'}`;
      cursorOffset = insert.length;
      break;
  }
  
  editorView.dispatch({
    changes: { from, to, insert },
    selection: { anchor: from + cursorOffset }
  });
  
  editorView.focus();
}

// 注册快捷键
document.addEventListener('keydown', (e) => {
  // ESC 退出全屏
  if (e.key === "Escape" && isFullscreen) {
    e.preventDefault();
    toggleFullscreen();
    return;
  }

  const isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0;
  const cmdKey = isMac ? e.metaKey : e.ctrlKey;
  
  if (cmdKey && e.key === 's') {
    e.preventDefault();
    if (currentFilePath && !isSaved) {
      saveFile(currentFilePath);
    }
  }
  
  if (cmdKey && e.key === 'b' && isEditMode) {
    e.preventDefault();
    executeEditorAction('bold');
  }
  
  if (cmdKey && e.key === 'i' && isEditMode) {
    e.preventDefault();
    executeEditorAction('italic');
  }
  
  if (cmdKey && e.shiftKey && e.key === 'z' && isEditMode && editorView) {
    e.preventDefault();
    redo(editorView);
  }
  
  if (cmdKey && e.key === 'z' && isEditMode && editorView) {
    e.preventDefault();
    undo(editorView);
  }
});

// 监听菜单事件
ipcRenderer.on('menu-open-file', () => {
  openFileDialog();
});

ipcRenderer.on('menu-open-folder', () => {
  openFolderDialog();
});

ipcRenderer.on('menu-save-file', () => {
  if (currentFilePath && !isSaved) {
    saveFile(currentFilePath);
  }
});

ipcRenderer.on('window-closing', () => {
  if (!isSaved) {
    showUnsavedDialog(() => {
      ipcRenderer.invoke('close-window');
    });
  } else {
    ipcRenderer.invoke('close-window');
  }
});

// 按钮点击事件
btnOpen.addEventListener('click', openFileDialog);
btnSave.addEventListener('click', () => {
  if (currentFilePath) {
    saveFile(currentFilePath);
  }
});
btnTheme.addEventListener('click', toggleTheme);
btnOpenFolder.addEventListener('click', openFolderDialog);
btnMode.addEventListener('click', () => {
  toggleEditMode();
});
btnFullscreen.addEventListener('click', toggleFullscreen);

// 右键菜单项点击
contextMenu.addEventListener('click', (e) => {
  const target = e.target as HTMLElement;
  const action = target.dataset.action;
  
  if (contextMenuTarget) {
    if (action === 'open') {
      if (!isSaved && currentFilePath !== contextMenuTarget.path) {
        showUnsavedDialog(() => {
          loadFile(contextMenuTarget!.path);
        });
      } else {
        loadFile(contextMenuTarget.path);
      }
    } else if (action === 'rename') {
      renameFile(contextMenuTarget);
    } else if (action === 'delete') {
      deleteFile(contextMenuTarget);
    }
  }
  
  hideContextMenu();
});

// 点击其他地方隐藏右键菜单
document.addEventListener('click', (e) => {
  if (!contextMenu.contains(e.target as Node)) {
    hideContextMenu();
  }
});

// 编辑器工具栏点击
editorToolbar.addEventListener('click', (e) => {
  const target = e.target as HTMLElement;
  const btn = target.closest('.editor-btn') as HTMLElement;
  
  if (btn) {
    const action = btn.dataset.action;
    if (action) {
      executeEditorAction(action);
    }
  }
});

// 拖放支持
document.addEventListener('dragover', (e: DragEvent) => {
  e.preventDefault();
  e.stopPropagation();
});

document.addEventListener('drop', (e: DragEvent) => {
  e.preventDefault();
  e.stopPropagation();

  const files = e.dataTransfer?.files;
  if (files && files.length > 0) {
    const file = files[0];
    if (file.name.endsWith('.md') || file.name.endsWith('.markdown')) {
      if (!isSaved && currentFilePath !== file.path) {
        showUnsavedDialog(() => {
          loadFile(file.path);
        });
      } else {
        loadFile(file.path);
      }
    }
  }
});

// 欢迎界面
function showWelcome(): void {
  const welcomeContent = `
# 欢迎使用 Markdown Reader

## 使用方法

1. 点击左侧 **浏览文件夹** 按钮选择包含 Markdown 文件的文件夹
2. 点击 **打开文件** 按钮选择单个 Markdown 文件
3. 或者直接将 .md 文件拖放到窗口中
4. 点击 **切换模式** 在编辑模式和预览模式间切换

## 功能特性

- ✨ 实时预览 Markdown 渲染效果
- 📝 完整的 Markdown 编辑器
- 📁 文件夹浏览和管理
- 🎨 支持代码语法高亮
- 🌙 支持暗色主题
- ⌨️ 快捷键支持

## 快捷键

- \`Cmd/Ctrl + O\` - 打开文件
- \`Cmd/Ctrl + Shift + O\` - 打开文件夹
- \`Cmd/Ctrl + S\` - 保存文件
- \`Cmd/Ctrl + B\` - 加粗（编辑模式）
- \`Cmd/Ctrl + I\` - 斜体（编辑模式）
- \`Cmd/Ctrl + Z\` - 撤销
- \`Cmd/Ctrl + Shift + Z\` - 重做

---

*开始打开一个 Markdown 文件试试吧！*
  `;
  
  renderMarkdown(welcomeContent);

// 悬浮工具栏按钮事件
fsBtnOpen.addEventListener('click', openFileDialog);
fsBtnSave.addEventListener('click', () => {
  if (currentFilePath) {
    saveFile(currentFilePath);
  }
});
fsBtnMode.addEventListener('click', toggleEditMode);
fsBtnFullscreen.addEventListener('click', toggleFullscreen);
fsBtnTheme.addEventListener('click', toggleTheme);

// 悬浮工具栏编辑器工具栏按钮事件
fsEditorToolbar.addEventListener('click', (e) => {
  const target = e.target as HTMLElement;
  const btn = target.closest('.editor-btn') as HTMLElement;
  
  if (btn) {
    const action = btn.dataset.action;
    if (action) {
      executeEditorAction(action);
    }
  }
});
}

// 初始化
console.log('Initializing app...');
loadSavedTheme();
loadFileHistory();
loadLastFolder();
showWelcome();
console.log('=== Renderer Process Ready ===');
