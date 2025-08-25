// 全局变量
let sentences = [];
let folders = [];
let currentSentenceIndex = 0;
let currentFolderId = null;
let selectedText = '';
let selectedRange = null;

// 自动生成ID
let nextFolderId = 1;
let nextSentenceId = 1;

// localStorage键名
const STORAGE_KEYS = {
    sentences: 'japanese_learning_sentences',
    folders: 'japanese_learning_folders',
    nextFolderId: 'japanese_learning_next_folder_id',
    nextSentenceId: 'japanese_learning_next_sentence_id',
    githubToken: 'japanese_learning_github_token',
    gistId: 'japanese_learning_gist_id',
    lastSyncTime: 'japanese_learning_last_sync_time'
};

// 云同步相关变量
let cloudSyncEnabled = false;
let githubToken = '';
let gistId = '';
let lastSyncTime = null;
let syncInProgress = false;

// 初始化
document.addEventListener('DOMContentLoaded', function() {
    initializeApp();
    
    // 添加键盘事件监听
    document.addEventListener('keydown', function(e) {
        const form = document.getElementById('addSentenceForm');
        if (form.style.display === 'block') {
            if (e.key === 'Enter' && e.ctrlKey) {
                e.preventDefault();
                submitNewSentence();
            } else if (e.key === 'Escape') {
                e.preventDefault();
                hideAddSentenceForm();
            }
        }
    });
    
    // 添加导出模式切换事件监听器
    document.addEventListener('change', function(e) {
        if (e.target.name === 'exportMode') {
            updatePreview();
        }
    });
});

function initializeApp() {
    // 加载云同步配置
    loadCloudSyncConfig();
    
    // 绑定标记按钮事件
    document.querySelectorAll('.mark-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            const type = this.getAttribute('data-type');
            markSelectedText(type);
        });
    });

    // 绑定小句标记按钮事件
    document.querySelectorAll('.clause-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            const color = this.getAttribute('data-color');
            markClause(color);
        });
    });

    // 绑定文本选择事件
    document.getElementById('sentenceText').addEventListener('mouseup', handleTextSelection);
    document.getElementById('sentenceText').addEventListener('keyup', handleTextSelection);
    
    // 为输入框添加自动保存和实时预览更新
    const vocabularyInput = document.getElementById('vocabularyInput');
    const grammarInput = document.getElementById('grammarInput');
    
    function handleInputChange() {
        // 自动保存笔记内容（不显示消息）
        saveCurrentMarks(false);
        
        // 如果导出模态框打开，更新预览
        if (document.getElementById('exportModal').style.display === 'block') {
            updatePreview();
        }
    }
    
    if (vocabularyInput) {
        vocabularyInput.addEventListener('input', handleInputChange);
        vocabularyInput.addEventListener('blur', handleInputChange);
    }
    
    if (grammarInput) {
        grammarInput.addEventListener('input', handleInputChange);
        grammarInput.addEventListener('blur', handleInputChange);
    }

    // 绑定导出模式切换事件
    document.querySelectorAll('input[name="exportMode"]').forEach(radio => {
        radio.addEventListener('change', function() {
            if (document.getElementById('exportModal').style.display === 'block') {
                updatePreview();
            }
        });
    });

    // 尝试从localStorage加载数据，如果没有则加载示例句子
    if (!loadFromLocalStorage()) {
        loadSampleSentences();
    } else {
        updateFolderTree();
        if (sentences.length > 0) {
            displaySentence(0);
        }
    }
    
    // 如果启用了云同步，尝试从云端同步数据
    if (cloudSyncEnabled) {
        downloadFromCloud(false); // 静默同步
    }
}

// 保存数据到localStorage
function saveToLocalStorage() {
    try {
        localStorage.setItem(STORAGE_KEYS.sentences, JSON.stringify(sentences));
        localStorage.setItem(STORAGE_KEYS.folders, JSON.stringify(folders));
        localStorage.setItem(STORAGE_KEYS.nextFolderId, nextFolderId.toString());
        localStorage.setItem(STORAGE_KEYS.nextSentenceId, nextSentenceId.toString());
    } catch (error) {
        console.error('保存数据失败:', error);
        showSuccessMessage('保存失败，请检查浏览器存储空间');
    }
}

// 从localStorage加载数据
function loadFromLocalStorage() {
    try {
        const savedSentences = localStorage.getItem(STORAGE_KEYS.sentences);
        const savedFolders = localStorage.getItem(STORAGE_KEYS.folders);
        const savedNextFolderId = localStorage.getItem(STORAGE_KEYS.nextFolderId);
        const savedNextSentenceId = localStorage.getItem(STORAGE_KEYS.nextSentenceId);
        
        if (savedSentences && savedFolders) {
            sentences = JSON.parse(savedSentences);
            folders = JSON.parse(savedFolders);
            nextFolderId = savedNextFolderId ? parseInt(savedNextFolderId) : 1;
            nextSentenceId = savedNextSentenceId ? parseInt(savedNextSentenceId) : 1;
            return true;
        }
    } catch (error) {
        console.error('加载数据失败:', error);
    }
    return false;
}

// 清除本地数据
function clearLocalStorage() {
    if (confirm('确定要清除所有本地数据吗？此操作不可恢复！')) {
        localStorage.removeItem(STORAGE_KEYS.sentences);
        localStorage.removeItem(STORAGE_KEYS.folders);
        localStorage.removeItem(STORAGE_KEYS.nextFolderId);
        localStorage.removeItem(STORAGE_KEYS.nextSentenceId);
        loadSampleSentences();
        showSuccessMessage('已清除本地数据并重置为示例数据');
    }
}

// 加载示例句子
function loadSampleSentences() {
    // 初始化默认文件夹
    folders = [
        {
            id: 0,
            name: '默认文件夹',
            createdAt: new Date().toISOString()
        }
    ];
    
    const sampleSentences = [
        {
            id: nextSentenceId++,
            text: '私は毎日日本語を勉強しています。',
            vocabulary: [
                {
                    kanji: '私',
                    kana: 'わたし',
                    partOfSpeech: '代名詞',
                    translation: '我',
                    memoryTip: ''
                },
                {
                    kanji: '毎日',
                    kana: 'まいにち',
                    partOfSpeech: '名詞',
                    translation: '每天',
                    memoryTip: ''
                },
                {
                    kanji: '日本語',
                    kana: 'にほんご',
                    partOfSpeech: '名詞',
                    translation: '日语',
                    memoryTip: ''
                },
                {
                    kanji: '勉強',
                    kana: 'べんきょう',
                    partOfSpeech: '名詞・動詞',
                    translation: '学习',
                    memoryTip: ''
                }
            ],
            grammar: '現在進行形：～ています\n表示正在进行的动作或状态',
            folderId: 0,
            marks: [],
            createdAt: new Date().toISOString(),
            lastModified: new Date().toISOString()
        },
        {
            id: nextSentenceId++,
            text: '桜が咲いている公園で友達と会いました。',
            vocabulary: [
                {
                    kanji: '桜',
                    kana: 'さくら',
                    partOfSpeech: '名詞',
                    translation: '樱花',
                    memoryTip: ''
                },
                {
                    kanji: '咲く',
                    kana: 'さく',
                    partOfSpeech: '動詞',
                    translation: '开花',
                    memoryTip: ''
                },
                {
                    kanji: '公園',
                    kana: 'こうえん',
                    partOfSpeech: '名詞',
                    translation: '公园',
                    memoryTip: ''
                },
                {
                    kanji: '友達',
                    kana: 'ともだち',
                    partOfSpeech: '名詞',
                    translation: '朋友',
                    memoryTip: ''
                }
            ],
            grammar: '連体修飾：桜が咲いている公園\n过去时：会いました',
            folderId: 0,
            marks: [],
            createdAt: new Date().toISOString(),
            lastModified: new Date().toISOString()
        }
    ];
    
    sentences = sampleSentences;
    saveToLocalStorage();
    updateFolderTree();
    displaySentence(0);
}

// 显示添加句子表单
function addSentence() {
    const form = document.getElementById('addSentenceForm');
    const select = document.getElementById('targetFolderSelect');
    
    // 更新文件夹选项
    select.innerHTML = '';
    folders.forEach(folder => {
        const option = document.createElement('option');
        option.value = folder.id;
        option.textContent = folder.name;
        if (folder.id === (currentFolderId || 0)) {
            option.selected = true;
        }
        select.appendChild(option);
    });
    
    form.style.display = 'block';
    document.getElementById('newSentenceText').focus();
}

// 隐藏添加句子表单
function hideAddSentenceForm() {
    const form = document.getElementById('addSentenceForm');
    form.style.display = 'none';
    document.getElementById('newSentenceText').value = '';
}

// 提交新句子
function submitNewSentence() {
    const text = document.getElementById('newSentenceText').value.trim();
    const folderId = parseInt(document.getElementById('targetFolderSelect').value);
    
    if (!text) {
        alert('请输入句子内容！');
        return;
    }
    
    const newSentence = {
        id: nextSentenceId++,
        text: text,
        vocabulary: [],
        grammar: '',
        folderId: folderId,
        marks: [],
        createdAt: new Date().toISOString(),
        lastModified: new Date().toISOString()
    };
    
    sentences.push(newSentence);
    saveToLocalStorage();
    updateFolderTree();
    
    // 显示新添加的句子
    displaySentence(sentences.length - 1);
    
    hideAddSentenceForm();
    showSuccessMessage('句子添加成功！');
}

// 转换vocabulary格式的辅助函数
function convertVocabularyToNewFormat(vocabulary) {
    // 如果已经是新格式（数组），直接返回
    if (Array.isArray(vocabulary)) {
        return vocabulary;
    }
    
    // 如果是空值，返回空数组
    if (!vocabulary || vocabulary === '') {
        return [];
    }
    
    // 如果是旧格式（字符串），尝试解析
    if (typeof vocabulary === 'string') {
        const lines = vocabulary.split('\n').filter(line => line.trim());
        return lines.map(line => {
            // 解析格式：汉字（假名）- 翻译
            const match = line.match(/^(.+?)（(.+?)）\s*-\s*(.+)$/);
            if (match) {
                return {
                    kanji: match[1].trim(),
                    kana: match[2].trim(),
                    partOfSpeech: '',
                    translation: match[3].trim(),
                    memoryTip: ''
                };
            } else {
                // 如果格式不匹配，尝试简单分割
                const parts = line.split('-');
                if (parts.length >= 2) {
                    return {
                        kanji: parts[0].trim(),
                        kana: '',
                        partOfSpeech: '',
                        translation: parts.slice(1).join('-').trim(),
                        memoryTip: ''
                    };
                } else {
                    return {
                        kanji: line.trim(),
                        kana: '',
                        partOfSpeech: '',
                        translation: '',
                        memoryTip: ''
                    };
                }
            }
        });
    }
    
    // 其他情况返回空数组
    return [];
}

// 导入句子
function importSentences() {
    const file = document.getElementById('importFile').files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const content = e.target.result;
            let importedSentences = [];
            
            if (file.name.endsWith('.json')) {
                const jsonData = JSON.parse(content);
                
                // 检查是否是新的导出格式
                if (jsonData.version && jsonData.sentences) {
                    // 新格式：包含版本信息和完整数据结构
                    importedSentences = jsonData.sentences.map(item => ({
                        id: nextSentenceId++,
                        text: item.text || '',
                        vocabulary: convertVocabularyToNewFormat(item.vocabulary),
                        grammar: item.grammar || '',
                        folderId: item.folderId || 0,
                        marks: item.marks || [],
                        createdAt: item.createdAt || new Date().toISOString(),
                        lastModified: new Date().toISOString()
                    }));
                    
                    // 导入文件夹信息
                    if (jsonData.folders && jsonData.folders.length > 0) {
                        jsonData.folders.forEach(folder => {
                            if (!folders.find(f => f.name === folder.name)) {
                                folders.push({
                                    id: nextFolderId++,
                                    name: folder.name,
                                    createdAt: folder.createdAt || new Date().toISOString()
                                });
                            }
                        });
                    }
                } else if (Array.isArray(jsonData)) {
                    // 旧格式：直接是句子数组
                    importedSentences = jsonData.map(item => ({
                        id: nextSentenceId++,
                        text: item.text || item,
                        vocabulary: convertVocabularyToNewFormat(item.vocabulary),
                        grammar: item.grammar || '',
                        folderId: 0,
                        marks: item.marks || [],
                        createdAt: new Date().toISOString(),
                        lastModified: new Date().toISOString()
                    }));
                }
            } else {
                // 文本文件：每行一个句子
                const lines = content.split('\n').filter(line => line.trim());
                importedSentences = lines.map(line => ({
                    id: nextSentenceId++,
                    text: line.trim(),
                    vocabulary: [],
                    grammar: '',
                    folderId: 0,
                    marks: [],
                    createdAt: new Date().toISOString(),
                    lastModified: new Date().toISOString()
                }));
            }
            
            // 过滤重复句子
            const existingTexts = new Set(sentences.map(s => s.text));
            const newSentences = importedSentences.filter(s => !existingTexts.has(s.text));
            
            sentences = sentences.concat(newSentences);
            saveToLocalStorage();
            updateFolderTree();
            
            showSuccessMessage(`成功导入 ${newSentences.length} 个句子！`);
        } catch (error) {
            alert('导入失败：' + error.message);
        }
    };
    
    reader.readAsText(file, 'UTF-8');
}

// 更新文件夹树
function updateFolderTree() {
    const folderTree = document.getElementById('folderTree');
    folderTree.innerHTML = '';
    
    folders.forEach(folder => {
        // 创建文件夹容器
        const folderContainer = document.createElement('div');
        folderContainer.className = 'folder-container';
        
        // 创建文件夹项
        const folderElement = document.createElement('div');
        folderElement.className = `folder-item ${currentFolderId === folder.id ? 'active' : ''}`;
        folderElement.dataset.folderId = folder.id;
        folderElement.onclick = () => selectFolder(folder.id);
        
        // 添加文件夹拖拽支持
        folderElement.addEventListener('dragover', handleDragOver);
        folderElement.addEventListener('drop', handleDrop);
        
        folderElement.innerHTML = `
            <span class="folder-icon">📁</span>
            <span class="folder-name">${folder.name}</span>
            <span class="folder-count">(${sentences.filter(s => s.folderId === folder.id).length})</span>
            <div class="folder-actions">
                <button class="action-btn" onclick="event.stopPropagation(); renameFolder(${folder.id})" title="重命名">✏️</button>
                ${folder.id !== 0 ? `<button class="action-btn" onclick="event.stopPropagation(); deleteFolder(${folder.id})" title="删除">🗑️</button>` : ''}
            </div>
        `;
        
        folderContainer.appendChild(folderElement);
        
        // 添加该文件夹下的句子
        const folderSentences = sentences.filter(s => s.folderId === folder.id);
        const folderContent = document.createElement('div');
        folderContent.className = 'folder-content';
        
        folderSentences.forEach((sentence, index) => {
            const sentenceElement = document.createElement('div');
            const globalIndex = sentences.indexOf(sentence);
            sentenceElement.className = `sentence-item ${currentSentenceIndex === globalIndex ? 'active' : ''}`;
            
            // 添加拖拽属性
            sentenceElement.draggable = true;
            sentenceElement.dataset.sentenceId = sentence.id;
            sentenceElement.dataset.folderId = folder.id;
            
            sentenceElement.innerHTML = `
                <span class="drag-handle">⋮⋮</span>
                <span class="sidebar-sentence-text">${sentence.text.substring(0, 25)}${sentence.text.length > 25 ? '...' : ''}</span>
                <div class="folder-actions">
                    <button class="action-btn" onclick="event.stopPropagation(); deleteSentence(${sentence.id})" title="删除">🗑️</button>
                </div>
            `;
            
            // 拖拽事件
            sentenceElement.addEventListener('dragstart', handleDragStart);
            sentenceElement.addEventListener('dragover', handleDragOver);
            sentenceElement.addEventListener('drop', handleDrop);
            sentenceElement.addEventListener('dragend', handleDragEnd);
            
            sentenceElement.onclick = (e) => {
                if (!e.target.classList.contains('drag-handle')) {
                    displaySentence(globalIndex);
                }
            };
            
            folderContent.appendChild(sentenceElement);
        });
        
        folderContainer.appendChild(folderContent);
        folderTree.appendChild(folderContainer);
    });
}

// 创建文件夹
function createFolder() {
    // 检查是否已经有输入框在显示
    if (document.getElementById('folderNameInput')) {
        return;
    }
    
    // 创建输入框元素
    const inputContainer = document.createElement('div');
    inputContainer.id = 'folderNameInput';
    inputContainer.className = 'folder-name-input';
    inputContainer.innerHTML = `
        <input type="text" placeholder="请输入文件夹名称" maxlength="20" />
        <div class="input-actions">
            <button class="btn-confirm" onclick="confirmCreateFolder()">确认</button>
            <button class="btn-cancel" onclick="cancelCreateFolder()">取消</button>
        </div>
    `;
    
    // 插入到侧边栏顶部
    const sidebar = document.querySelector('.sidebar');
    sidebar.insertBefore(inputContainer, sidebar.firstChild.nextSibling);
    
    // 聚焦输入框
    const input = inputContainer.querySelector('input');
    input.focus();
    
    // 添加回车键确认
    input.addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            confirmCreateFolder();
        } else if (e.key === 'Escape') {
            cancelCreateFolder();
        }
    });
}

function confirmCreateFolder() {
    const inputContainer = document.getElementById('folderNameInput');
    if (!inputContainer) return;
    
    const input = inputContainer.querySelector('input');
    const name = input.value.trim();
    
    if (name) {
        const newFolder = {
            id: nextFolderId++,
            name: name,
            createdAt: new Date().toISOString()
        };
        
        folders.push(newFolder);
        saveToLocalStorage();
        updateFolderTree();
        showSuccessMessage('文件夹创建成功！');
    }
    
    // 移除输入框
    inputContainer.remove();
}

function cancelCreateFolder() {
    const inputContainer = document.getElementById('folderNameInput');
    if (inputContainer) {
        inputContainer.remove();
    }
}

// 选择文件夹
function selectFolder(folderId) {
    currentFolderId = folderId;
    updateFolderTree();
}

// 重命名文件夹
function renameFolder(folderId) {
    const folder = folders.find(f => f.id === folderId);
    if (!folder) return;
    
    // 检查是否已经有重命名输入框在显示
    if (document.getElementById('folderRenameInput')) {
        return;
    }
    
    // 找到对应的文件夹元素
    const folderElement = document.querySelector(`[data-folder-id="${folderId}"]`);
    if (!folderElement) return;
    
    // 创建输入框
    const inputContainer = document.createElement('div');
    inputContainer.id = 'folderRenameInput';
    inputContainer.className = 'folder-rename-input';
    inputContainer.innerHTML = `
        <input type="text" value="${folder.name}" maxlength="20" />
        <div class="input-actions">
            <button class="btn-confirm" onclick="confirmRenameFolder(${folderId})">确认</button>
            <button class="btn-cancel" onclick="cancelRenameFolder()">取消</button>
        </div>
    `;
    
    // 替换文件夹名称显示
    const folderName = folderElement.querySelector('.folder-name');
    const originalContent = folderName.innerHTML;
    folderName.innerHTML = '';
    folderName.appendChild(inputContainer);
    
    // 聚焦并选中文本
    const input = inputContainer.querySelector('input');
    input.focus();
    input.select();
    
    // 存储原始内容以便取消时恢复
    inputContainer.dataset.originalContent = originalContent;
    
    // 添加键盘事件
    input.addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            confirmRenameFolder(folderId);
        } else if (e.key === 'Escape') {
            cancelRenameFolder();
        }
    });
}

function confirmRenameFolder(folderId) {
    const inputContainer = document.getElementById('folderRenameInput');
    if (!inputContainer) return;
    
    const input = inputContainer.querySelector('input');
    const newName = input.value.trim();
    const folder = folders.find(f => f.id === folderId);
    
    if (newName && newName !== folder.name) {
        folder.name = newName;
        saveToLocalStorage();
        updateFolderTree();
        showSuccessMessage('文件夹重命名成功！');
    } else {
        // 如果没有更改，直接恢复原始显示
        cancelRenameFolder();
    }
}

function cancelRenameFolder() {
    const inputContainer = document.getElementById('folderRenameInput');
    if (!inputContainer) return;
    
    const folderName = inputContainer.closest('.folder-name');
    const originalContent = inputContainer.dataset.originalContent;
    
    folderName.innerHTML = originalContent;
}

// 删除文件夹
function deleteFolder(folderId) {
    if (folderId === 0) {
        alert('默认文件夹不能删除！');
        return;
    }
    
    const folder = folders.find(f => f.id === folderId);
    if (folder && confirm(`确定要删除文件夹 "${folder.name}" 吗？文件夹中的句子将移动到默认文件夹。`)) {
        // 将文件夹中的句子移动到默认文件夹
        sentences.forEach(sentence => {
            if (sentence.folderId === folderId) {
                sentence.folderId = 0;
            }
        });
        
        // 删除文件夹
        folders = folders.filter(f => f.id !== folderId);
        
        if (currentFolderId === folderId) {
            currentFolderId = 0;
        }
        
        saveToLocalStorage();
        updateFolderTree();
        showSuccessMessage('文件夹删除成功！');
    }
}

// 拖拽相关变量
let draggedElement = null;
let draggedSentenceId = null;

// 拖拽开始
function handleDragStart(e) {
    draggedElement = e.target;
    draggedSentenceId = parseInt(e.target.dataset.sentenceId);
    e.target.style.opacity = '0.5';
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/html', e.target.outerHTML);
}

// 拖拽经过
function handleDragOver(e) {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    
    const targetElement = e.target.closest('.sentence-item, .folder-item');
    if (targetElement && targetElement !== draggedElement) {
        targetElement.style.borderTop = '2px solid var(--tea-green)';
    }
}

// 拖拽放下
function handleDrop(e) {
    e.preventDefault();
    
    const targetElement = e.target.closest('.sentence-item, .folder-item');
    if (!targetElement || targetElement === draggedElement) return;
    
    const draggedSentence = sentences.find(s => s.id === draggedSentenceId);
    if (!draggedSentence) return;
    
    if (targetElement.classList.contains('folder-item')) {
        // 拖拽到文件夹：移动到该文件夹
        const targetFolderId = parseInt(targetElement.dataset.folderId);
        draggedSentence.folderId = targetFolderId;
    } else if (targetElement.classList.contains('sentence-item')) {
        // 拖拽到句子：调整顺序
        const targetSentenceId = parseInt(targetElement.dataset.sentenceId);
        const targetSentence = sentences.find(s => s.id === targetSentenceId);
        
        if (targetSentence) {
            // 移动到同一文件夹
            draggedSentence.folderId = targetSentence.folderId;
            
            // 调整句子顺序
            const draggedIndex = sentences.indexOf(draggedSentence);
            const targetIndex = sentences.indexOf(targetSentence);
            
            // 从原位置移除
            sentences.splice(draggedIndex, 1);
            
            // 插入到新位置
            const newTargetIndex = draggedIndex < targetIndex ? targetIndex - 1 : targetIndex;
            sentences.splice(newTargetIndex, 0, draggedSentence);
        }
    }
    
    draggedSentence.lastModified = new Date().toISOString();
    saveToLocalStorage();
    updateFolderTree();
    showSuccessMessage('句子移动成功！');
}

// 拖拽结束
function handleDragEnd(e) {
    e.target.style.opacity = '1';
    
    // 清除所有拖拽样式
    document.querySelectorAll('.sentence-item, .folder-item').forEach(el => {
        el.style.borderTop = '';
    });
    
    draggedElement = null;
    draggedSentenceId = null;
}

// 移动句子到文件夹
function moveSentence(sentenceId, targetFolderId) {
    const sentence = sentences.find(s => s.id === sentenceId);
    if (sentence) {
        sentence.folderId = targetFolderId;
        sentence.lastModified = new Date().toISOString();
        saveToLocalStorage();
        updateFolderTree();
    }
}

// 删除句子
function deleteSentence(sentenceId) {
    const sentence = sentences.find(s => s.id === sentenceId);
    if (sentence && confirm(`确定要删除句子 "${sentence.text}" 吗？`)) {
        const sentenceIndex = sentences.indexOf(sentence);
        sentences = sentences.filter(s => s.id !== sentenceId);
        
        // 调整当前句子索引
        if (currentSentenceIndex >= sentences.length) {
            currentSentenceIndex = Math.max(0, sentences.length - 1);
        }
        
        saveToLocalStorage();
        updateFolderTree();
        
        if (sentences.length > 0) {
            displaySentence(currentSentenceIndex);
        } else {
            document.getElementById('sentenceText').textContent = '请添加或导入句子开始学习';
        }
        
        showSuccessMessage('句子删除成功！');
    }
}

// 显示句子
function displaySentence(index) {
    if (index >= 0 && index < sentences.length) {
        currentSentenceIndex = index;
        const sentence = sentences[index];
        
        // 显示句子文本
        const sentenceElement = document.getElementById('sentenceText');
        sentenceElement.innerHTML = sentence.text;
        
        // 应用已有的标记
        if (sentence.marks && sentence.marks.length > 0) {
            applyMarks(sentenceElement, sentence.marks);
        }
        
        // 更新vocabulary表格
        // 确保vocabulary是数组格式
        if (sentence.vocabulary && typeof sentence.vocabulary === 'string') {
            sentence.vocabulary = convertVocabularyToNewFormat(sentence.vocabulary);
        }
        renderVocabularyTable(sentence.vocabulary || []);
        document.getElementById('grammarInput').innerHTML = sentence.grammar || '';
        
        // 更新文件夹树选中状态
        updateFolderTree();
        
        // 如果导出模态框打开，更新预览
        if (document.getElementById('exportModal').style.display === 'block') {
            updatePreview();
        }
    }
}

// 清空句子显示
function clearSentenceDisplay() {
    document.getElementById('sentenceText').innerHTML = '';
    renderVocabularyTable([]);
    document.getElementById('grammarInput').innerHTML = '';
    currentSentenceIndex = -1;
}

// 标记选中文本
function markSelectedText(type) {
    if (!selectedText || !selectedRange) {
        alert('请先选择要标记的文本');
        return;
    }
    
    // 获取选择的文本内容和位置信息
    const sentenceElement = document.getElementById('sentenceText');
    const fullText = sentenceElement.textContent;
    const beforeText = selectedRange.startContainer.textContent.substring(0, selectedRange.startOffset);
    const afterText = selectedRange.endContainer.textContent.substring(selectedRange.endOffset);
    
    // 计算在完整文本中的位置
    const startPos = getSelectionStartPosition(sentenceElement, selectedRange);
    
    // 创建新的标记
    const newMark = {
        text: selectedText,
        type: `mark-${type}`,
        position: startPos
    };
    
    // 获取当前所有标记
    let currentMarks = [];
    if (currentSentenceIndex >= 0 && currentSentenceIndex < sentences.length) {
        currentMarks = sentences[currentSentenceIndex].marks || [];
    }
    
    // 添加新标记
    currentMarks.push(newMark);
    
    // 重新应用所有标记
    sentenceElement.innerHTML = fullText;
    applyMarks(sentenceElement, currentMarks);
    
    // 清除选择
    window.getSelection().removeAllRanges();
    selectedText = '';
    selectedRange = null;
    
    // 保存标记
    saveCurrentMarks();
}

// 标记小句
function markClause(color) {
    if (!selectedText || !selectedRange) {
        alert('请先选择要标记的文本');
        return;
    }
    
    // 获取选择的文本内容和位置信息
    const sentenceElement = document.getElementById('sentenceText');
    const fullText = sentenceElement.textContent;
    
    // 计算在完整文本中的位置
    const startPos = getSelectionStartPosition(sentenceElement, selectedRange);
    
    // 创建新的标记
    const newMark = {
        text: selectedText,
        type: `clause-${color}`,
        position: startPos
    };
    
    // 获取当前所有标记
    let currentMarks = [];
    if (currentSentenceIndex >= 0 && currentSentenceIndex < sentences.length) {
        currentMarks = sentences[currentSentenceIndex].marks || [];
    }
    
    // 添加新标记
    currentMarks.push(newMark);
    
    // 重新应用所有标记
    sentenceElement.innerHTML = fullText;
    applyMarks(sentenceElement, currentMarks);
    
    // 清除选择
    window.getSelection().removeAllRanges();
    selectedText = '';
    selectedRange = null;
    
    // 保存标记
    saveCurrentMarks();
}

// 清除标记
function clearMarks() {
    const sentenceElement = document.getElementById('sentenceText');
    const text = sentenceElement.textContent;
    sentenceElement.innerHTML = text;
    
    // 保存清除后的状态
    saveCurrentMarks();
}

// 保存当前标记
function saveCurrentMarks(showMessage = true) {
    if (currentSentenceIndex >= 0 && currentSentenceIndex < sentences.length) {
        const sentenceElement = document.getElementById('sentenceText');
        sentences[currentSentenceIndex].marks = extractMarks(sentenceElement);
        
        // 保存标记后的HTML内容用于导出
        sentences[currentSentenceIndex].markedText = sentenceElement.innerHTML;
        
        // 同时保存输入框内容
        // vocabulary现在是数组格式，不需要从DOM获取
        const grammarElement = document.getElementById('grammarInput');
        if (grammarElement) {
            sentences[currentSentenceIndex].grammar = grammarElement.innerHTML;
        }
        
        // 更新最后修改时间
        sentences[currentSentenceIndex].lastModified = new Date().toISOString();
        
        // 保存到localStorage
        saveToLocalStorage();
        
        // 更新文件夹树显示
        updateFolderTree();
        
        // 如果导出模态框打开，更新预览
        if (document.getElementById('exportModal').style.display === 'block') {
            updatePreview();
        }
        
        if (showMessage) {
            showSuccessMessage('已保存当前标记');
        }
    }
}

// 增强的文本选择处理
function handleTextSelection() {
    const selection = window.getSelection();
    
    // 清除之前的选择高亮
    document.querySelectorAll('.text-selected').forEach(el => {
        const parent = el.parentNode;
        parent.replaceChild(document.createTextNode(el.textContent), el);
        parent.normalize();
    });
    
    if (selection.rangeCount > 0 && !selection.isCollapsed) {
        const range = selection.getRangeAt(0);
        const sentenceElement = document.getElementById('sentenceText');
        
        // 检查选择是否在句子元素内
        if (sentenceElement.contains(range.commonAncestorContainer) || 
            sentenceElement === range.commonAncestorContainer) {
            
            selectedText = selection.toString().trim();
            selectedRange = range.cloneRange();
            
            // 不再修改DOM，只保存选择信息
            // 这样避免了DOM结构被破坏导致的文本重复问题
        }
    } else {
        // 清除选择信息
        selectedText = '';
        selectedRange = null;
    }
}

// 提取标记信息
function extractMarks(element) {
    const marks = [];
    const walker = document.createTreeWalker(
        element,
        NodeFilter.SHOW_ELEMENT,
        {
            acceptNode: function(node) {
                if (node.tagName === 'SPAN' && 
                    (node.className.startsWith('mark-') || node.className.startsWith('clause-'))) {
                    return NodeFilter.FILTER_ACCEPT;
                }
                return NodeFilter.FILTER_SKIP;
            }
        }
    );
    
    let node;
    while (node = walker.nextNode()) {
        marks.push({
            text: node.textContent,
            type: node.className,
            position: getTextPosition(element, node)
        });
    }
    
    return marks;
}

// 获取文本位置
function getTextPosition(container, target) {
    const range = document.createRange();
    range.setStart(container, 0);
    range.setEnd(target, 0);
    return range.toString().length;
}

// 获取选择文本在容器中的起始位置
function getSelectionStartPosition(container, range) {
    const tempRange = document.createRange();
    tempRange.setStart(container, 0);
    tempRange.setEnd(range.startContainer, range.startOffset);
    return tempRange.toString().length;
}

// 应用标记
function applyMarks(element, marks) {
    const text = element.textContent;
    
    // 分离语法成分标记和小句标记
    const grammarMarks = marks.filter(mark => mark.type.startsWith('mark-'));
    const clauseMarks = marks.filter(mark => mark.type.startsWith('clause-'));
    
    // 创建标记映射数组
    const textArray = text.split('');
    const markMap = new Array(text.length).fill(null).map(() => ({ grammar: null, clause: null }));
    
    // 应用语法成分标记
    grammarMarks.forEach(mark => {
        for (let i = mark.position; i < mark.position + mark.text.length && i < text.length; i++) {
            markMap[i].grammar = mark.type;
        }
    });
    
    // 应用小句标记
    clauseMarks.forEach(mark => {
        for (let i = mark.position; i < mark.position + mark.text.length && i < text.length; i++) {
            markMap[i].clause = mark.type;
        }
    });
    
    // 构建HTML
    let html = '';
    let currentGrammar = null;
    let currentClause = null;
    
    for (let i = 0; i < textArray.length; i++) {
        const char = textArray[i];
        const newGrammar = markMap[i].grammar;
        const newClause = markMap[i].clause;
        
        // 检查是否需要关闭标签
        if (currentGrammar && currentGrammar !== newGrammar) {
            html += '</span>';
            currentGrammar = null;
        }
        if (currentClause && currentClause !== newClause) {
            html += '</span>';
            currentClause = null;
        }
        
        // 检查是否需要开启新标签
        if (newClause && newClause !== currentClause) {
            html += `<span class="${newClause}">`;
            currentClause = newClause;
        }
        if (newGrammar && newGrammar !== currentGrammar) {
            html += `<span class="${newGrammar}">`;
            currentGrammar = newGrammar;
        }
        
        html += char;
    }
    
    // 关闭剩余的标签
    if (currentGrammar) {
        html += '</span>';
    }
    if (currentClause) {
        html += '</span>';
    }
    
    element.innerHTML = html;
}

// 导出JSON
function exportJSON() {
    const exportData = {
        version: '1.1',
        exportDate: new Date().toISOString(),
        totalSentences: sentences.length,
        totalFolders: folders.length,
        nextFolderId: nextFolderId,
        nextSentenceId: nextSentenceId,
        folders: folders,
        sentences: sentences.map(sentence => ({
            id: sentence.id,
            text: sentence.text,
            vocabulary: sentence.vocabulary,
            grammar: sentence.grammar,
            folderId: sentence.folderId,
            marks: sentence.marks,
            createdAt: sentence.createdAt,
            lastModified: sentence.lastModified
        }))
    };
    
    const dataStr = JSON.stringify(exportData, null, 2);
    const dataBlob = new Blob([dataStr], {type: 'application/json'});
    
    const link = document.createElement('a');
    link.href = URL.createObjectURL(dataBlob);
    link.download = `japanese-sentences-backup-${new Date().toISOString().split('T')[0]}.json`;
    link.click();
    
    showSuccessMessage('备份文件导出成功！');
}

// 导入备份文件
function importBackup() {
    const file = document.getElementById('importBackupFile').files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const importData = JSON.parse(e.target.result);
            
            // 验证数据格式
            if (!importData.folders || !importData.sentences) {
                throw new Error('无效的备份文件格式');
            }
            
            // 确认导入
            if (confirm('导入备份将覆盖当前所有数据，确定要继续吗？')) {
                // 导入数据
                folders = importData.folders || [];
                sentences = importData.sentences || [];
                nextFolderId = importData.nextFolderId || Math.max(...folders.map(f => f.id), 0) + 1;
                nextSentenceId = importData.nextSentenceId || Math.max(...sentences.map(s => s.id), 0) + 1;
                
                // 保存到localStorage
                saveToLocalStorage();
                
                // 更新界面
                updateFolderTree();
                currentSentenceIndex = 0;
                currentFolderId = null;
                
                if (sentences.length > 0) {
                    displaySentence(0);
                } else {
                    document.getElementById('sentenceText').textContent = '请添加句子开始学习';
                }
                
                showSuccessMessage(`备份导入成功！导入了 ${folders.length} 个文件夹和 ${sentences.length} 个句子`);
            }
        } catch (error) {
            alert('导入失败：' + error.message);
        }
        
        // 清空文件输入
        document.getElementById('importBackupFile').value = '';
    };
    
    reader.readAsText(file);
}

// ==================== 云同步功能 ====================

// 加载云同步配置
function loadCloudSyncConfig() {
    githubToken = localStorage.getItem(STORAGE_KEYS.githubToken) || '';
    gistId = localStorage.getItem(STORAGE_KEYS.gistId) || '';
    lastSyncTime = localStorage.getItem(STORAGE_KEYS.lastSyncTime);
    cloudSyncEnabled = !!(githubToken && gistId);
}

// 保存云同步配置
function saveCloudSyncConfig() {
    if (githubToken) {
        localStorage.setItem(STORAGE_KEYS.githubToken, githubToken);
    }
    if (gistId) {
        localStorage.setItem(STORAGE_KEYS.gistId, gistId);
    }
    if (lastSyncTime) {
        localStorage.setItem(STORAGE_KEYS.lastSyncTime, lastSyncTime);
    }
}

// 显示云同步模态框
function showCloudSyncModal() {
    const modal = document.getElementById('cloudSyncModal');
    updateSyncModalState();
    modal.style.display = 'block';
}

// 关闭云同步模态框
function closeCloudSyncModal() {
    const modal = document.getElementById('cloudSyncModal');
    modal.style.display = 'none';
    // 清空敏感信息
    document.getElementById('githubToken').value = '';
    document.getElementById('syncCode').value = '';
}

// 更新同步模态框状态
function updateSyncModalState() {
    const setupDiv = document.getElementById('syncSetup');
    const connectDiv = document.getElementById('syncConnect');
    const manageDiv = document.getElementById('syncManage');
    const statusText = document.getElementById('syncStatusText');
    const statusDiv = document.getElementById('syncStatus');
    
    if (cloudSyncEnabled) {
        setupDiv.style.display = 'none';
        connectDiv.style.display = 'none';
        manageDiv.style.display = 'block';
        statusText.textContent = '已连接';
        statusDiv.className = 'sync-status';
        
        // 显示同步码和最后同步时间
        document.getElementById('currentSyncCode').textContent = generateSyncCode();
        document.getElementById('lastSyncTime').textContent = lastSyncTime ? 
            new Date(lastSyncTime).toLocaleString() : '从未';
    } else {
        setupDiv.style.display = 'block';
        connectDiv.style.display = 'none';
        manageDiv.style.display = 'none';
        statusText.textContent = '未配置';
        statusDiv.className = 'sync-status disconnected';
    }
}

// 生成同步码
function generateSyncCode() {
    if (!gistId || !githubToken) return '';
    // 同步码格式：gistId:tokenLast8Chars
    const tokenSuffix = githubToken.slice(-8);
    return `${gistId}:${tokenSuffix}`;
}

// 解析同步码
function parseSyncCode(syncCode) {
    const parts = syncCode.split(':');
    if (parts.length !== 2) {
        throw new Error('同步码格式错误');
    }
    return {
        gistId: parts[0],
        tokenSuffix: parts[1]
    };
}

// 设置云同步
async function setupCloudSync() {
    const token = document.getElementById('githubToken').value.trim();
    if (!token) {
        alert('请输入GitHub Token');
        return;
    }
    
    try {
        updateSyncStatus('正在创建云端数据...', 'syncing');
        
        // 验证token
        const userResponse = await fetch('https://api.github.com/user', {
            headers: {
                'Authorization': `token ${token}`,
                'Accept': 'application/vnd.github.v3+json'
            }
        });
        
        if (!userResponse.ok) {
            throw new Error('Token验证失败，请检查Token是否正确');
        }
        
        // 创建Gist
        const gistData = {
            description: 'Japanese Learning App Data',
            public: false,
            files: {
                'data.json': {
                    content: JSON.stringify({
                        version: '1.1',
                        lastModified: new Date().toISOString(),
                        folders: folders,
                        sentences: sentences,
                        nextFolderId: nextFolderId,
                        nextSentenceId: nextSentenceId
                    }, null, 2)
                }
            }
        };
        
        const gistResponse = await fetch('https://api.github.com/gists', {
            method: 'POST',
            headers: {
                'Authorization': `token ${token}`,
                'Accept': 'application/vnd.github.v3+json',
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(gistData)
        });
        
        if (!gistResponse.ok) {
            throw new Error('创建Gist失败');
        }
        
        const gist = await gistResponse.json();
        
        // 保存配置
        githubToken = token;
        gistId = gist.id;
        lastSyncTime = new Date().toISOString();
        cloudSyncEnabled = true;
        
        saveCloudSyncConfig();
        updateSyncModalState();
        
        showSuccessMessage('云同步设置成功！');
        
    } catch (error) {
        updateSyncStatus('设置失败', 'disconnected');
        alert('设置失败：' + error.message);
    }
}

// 连接到已有Gist
function connectToExistingGist() {
    document.getElementById('syncSetup').style.display = 'none';
    document.getElementById('syncConnect').style.display = 'block';
}

// 显示设置界面
function showSyncSetup() {
    document.getElementById('syncSetup').style.display = 'block';
    document.getElementById('syncConnect').style.display = 'none';
}

// 使用同步码连接
async function connectWithSyncCode() {
    const syncCode = document.getElementById('syncCode').value.trim();
    const token = document.getElementById('githubToken').value.trim();
    
    if (!syncCode || !token) {
        alert('请输入同步码和GitHub Token');
        return;
    }
    
    try {
        updateSyncStatus('正在连接...', 'syncing');
        
        const parsed = parseSyncCode(syncCode);
        
        // 验证token
        const userResponse = await fetch('https://api.github.com/user', {
            headers: {
                'Authorization': `token ${token}`,
                'Accept': 'application/vnd.github.v3+json'
            }
        });
        
        if (!userResponse.ok) {
            throw new Error('Token验证失败');
        }
        
        // 验证Gist访问权限
        const gistResponse = await fetch(`https://api.github.com/gists/${parsed.gistId}`, {
            headers: {
                'Authorization': `token ${token}`,
                'Accept': 'application/vnd.github.v3+json'
            }
        });
        
        if (!gistResponse.ok) {
            throw new Error('无法访问指定的Gist，请检查同步码是否正确');
        }
        
        // 保存配置
        githubToken = token;
        gistId = parsed.gistId;
        cloudSyncEnabled = true;
        
        saveCloudSyncConfig();
        
        // 下载数据
        await downloadFromCloud(true);
        
        updateSyncModalState();
        showSuccessMessage('连接成功！');
        
    } catch (error) {
        updateSyncStatus('连接失败', 'disconnected');
        alert('连接失败：' + error.message);
    }
}

// 手动同步
async function manualSync() {
    if (!cloudSyncEnabled) {
        alert('请先设置云同步');
        return;
    }
    
    try {
        updateSyncStatus('正在同步...', 'syncing');
        await uploadToCloud();
        updateSyncStatus('已连接', '');
        showSuccessMessage('同步成功！');
    } catch (error) {
        updateSyncStatus('同步失败', 'disconnected');
        alert('同步失败：' + error.message);
    }
}

// 从云端下载
async function downloadFromCloud(showMessage = true) {
    if (!cloudSyncEnabled) {
        if (showMessage) alert('请先设置云同步');
        return;
    }
    
    try {
        if (showMessage) updateSyncStatus('正在下载...', 'syncing');
        
        const response = await fetch(`https://api.github.com/gists/${gistId}`, {
            headers: {
                'Authorization': `token ${githubToken}`,
                'Accept': 'application/vnd.github.v3+json'
            }
        });
        
        if (!response.ok) {
            throw new Error('下载失败');
        }
        
        const gist = await response.json();
        const dataFile = gist.files['data.json'];
        
        if (!dataFile) {
            throw new Error('数据文件不存在');
        }
        
        const cloudData = JSON.parse(dataFile.content);
        
        // 合并数据（简单策略：云端数据覆盖本地）
        folders = cloudData.folders || [];
        sentences = cloudData.sentences || [];
        nextFolderId = cloudData.nextFolderId || 1;
        nextSentenceId = cloudData.nextSentenceId || 1;
        
        // 保存到本地
        saveToLocalStorage();
        
        // 更新界面
        updateFolderTree();
        currentSentenceIndex = 0;
        if (sentences.length > 0) {
            displaySentence(0);
        }
        
        lastSyncTime = new Date().toISOString();
        saveCloudSyncConfig();
        
        if (showMessage) {
            updateSyncStatus('已连接', '');
            showSuccessMessage('下载成功！');
        }
        
    } catch (error) {
        if (showMessage) {
            updateSyncStatus('下载失败', 'disconnected');
            alert('下载失败：' + error.message);
        }
    }
}

// 上传到云端
async function uploadToCloud() {
    if (!cloudSyncEnabled || syncInProgress) {
        return;
    }
    
    syncInProgress = true;
    
    try {
        const data = {
            version: '1.1',
            lastModified: new Date().toISOString(),
            folders: folders,
            sentences: sentences,
            nextFolderId: nextFolderId,
            nextSentenceId: nextSentenceId
        };
        
        const response = await fetch(`https://api.github.com/gists/${gistId}`, {
            method: 'PATCH',
            headers: {
                'Authorization': `token ${githubToken}`,
                'Accept': 'application/vnd.github.v3+json',
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                files: {
                    'data.json': {
                        content: JSON.stringify(data, null, 2)
                    }
                }
            })
        });
        
        if (!response.ok) {
            throw new Error('上传失败');
        }
        
        lastSyncTime = new Date().toISOString();
        saveCloudSyncConfig();
        
    } finally {
        syncInProgress = false;
    }
}

// 断开云同步连接
function disconnectCloudSync() {
    if (confirm('确定要断开云同步连接吗？本地数据将保留，但不再自动同步。')) {
        githubToken = '';
        gistId = '';
        lastSyncTime = null;
        cloudSyncEnabled = false;
        
        localStorage.removeItem(STORAGE_KEYS.githubToken);
        localStorage.removeItem(STORAGE_KEYS.gistId);
        localStorage.removeItem(STORAGE_KEYS.lastSyncTime);
        
        updateSyncModalState();
        showSuccessMessage('已断开云同步连接');
    }
}

// 复制同步码
function copySyncCode() {
    const syncCode = generateSyncCode();
    if (syncCode) {
        navigator.clipboard.writeText(syncCode).then(() => {
            showSuccessMessage('同步码已复制到剪贴板');
        }).catch(() => {
            // 降级方案
            const textArea = document.createElement('textarea');
            textArea.value = syncCode;
            document.body.appendChild(textArea);
            textArea.select();
            document.execCommand('copy');
            document.body.removeChild(textArea);
            showSuccessMessage('同步码已复制到剪贴板');
        });
    }
}

// 更新同步状态
function updateSyncStatus(text, status) {
    const statusText = document.getElementById('syncStatusText');
    const statusDiv = document.getElementById('syncStatus');
    
    if (statusText) statusText.textContent = text;
    if (statusDiv) {
        statusDiv.className = `sync-status ${status}`;
    }
}

// 显示版本历史
async function showVersionHistory() {
    if (!cloudSyncEnabled) {
        alert('请先设置云同步');
        return;
    }
    
    const versionHistory = document.getElementById('versionHistory');
    const versionList = document.getElementById('versionList');
    
    versionHistory.style.display = 'block';
    versionList.innerHTML = '<p class="loading">正在加载版本历史...</p>';
    
    try {
        // 获取Gist的commits历史
        const response = await fetch(`https://api.github.com/gists/${gistId}/commits`, {
            headers: {
                'Authorization': `token ${githubToken}`,
                'Accept': 'application/vnd.github.v3+json'
            }
        });
        
        if (!response.ok) {
            throw new Error('获取版本历史失败');
        }
        
        const commits = await response.json();
        
        if (commits.length === 0) {
            versionList.innerHTML = '<p class="no-versions">暂无版本历史</p>';
            return;
        }
        
        // 获取当前Gist信息以确定最新版本
        const currentGistResponse = await fetch(`https://api.github.com/gists/${gistId}`, {
            headers: {
                'Authorization': `token ${githubToken}`,
                'Accept': 'application/vnd.github.v3+json'
            }
        });
        
        const currentGist = await currentGistResponse.json();
        const currentVersion = currentGist.history?.[0]?.version || commits[0].version;
        
        // 过滤并渲染版本列表（只显示有更改的版本或当前版本）
        const filteredCommits = commits.filter((commit, index) => {
            const isCurrentVersion = commit.version === currentVersion;
            const hasChanges = commit.change_status && commit.change_status.total > 0;
            return isCurrentVersion || hasChanges;
        });
        
        if (filteredCommits.length === 0) {
            versionList.innerHTML = '<p class="no-versions">暂无版本历史</p>';
            return;
        }
        
        versionList.innerHTML = filteredCommits.map((commit, filteredIndex) => {
            const isCurrentVersion = commit.version === currentVersion;
            const commitDate = new Date(commit.committed_at).toLocaleString('zh-CN');
            const shortVersion = commit.version.substring(0, 8);
            const hasChanges = commit.change_status && commit.change_status.total > 0;
            // 找到原始索引
            const originalIndex = commits.findIndex(c => c.version === commit.version);
            
            return `
                <div class="version-item ${isCurrentVersion ? 'current' : ''}">
                    <div class="version-meta">
                        <span class="version-id">${shortVersion}</span>
                        <span class="version-date">${commitDate}</span>
                    </div>
                    <div class="version-info">
                        ${isCurrentVersion ? '<strong>当前版本</strong>' : `版本 ${filteredIndex + 1}`}
                        ${commit.change_status ? ` (${commit.change_status.total || 0} 个更改)` : ''}
                    </div>
                    <div class="version-actions">
                        ${hasChanges && !isCurrentVersion ? 
                            `<button class="btn-info" onclick="showVersionChanges('${commit.version}', ${originalIndex})">查看变化</button>` : 
                            ''}
                        <button class="btn-restore" 
                                onclick="restoreVersion('${commit.version}')" 
                                ${isCurrentVersion ? 'disabled' : ''}>
                            ${isCurrentVersion ? '当前版本' : '恢复到此版本'}
                        </button>
                    </div>
                    <div class="version-changes" id="changes-${commit.version}" style="display: none;">
                        <div class="changes-content">
                            <p class="loading">正在加载变化详情...</p>
                        </div>
                    </div>
                </div>
            `;
        }).join('');
        
    } catch (error) {
        versionList.innerHTML = `<p class="no-versions">加载失败: ${error.message}</p>`;
    }
}

// 隐藏版本历史
function hideVersionHistory() {
    const versionHistory = document.getElementById('versionHistory');
    versionHistory.style.display = 'none';
}

// 恢复到指定版本
async function restoreVersion(version) {
    if (!cloudSyncEnabled) {
        alert('请先设置云同步');
        return;
    }
    
    if (!confirm(`确定要恢复到版本 ${version.substring(0, 8)} 吗？\n\n⚠️ 警告：这将覆盖当前的所有数据！`)) {
        return;
    }
    
    try {
        updateSyncStatus('正在恢复版本...', 'syncing');
        
        // 获取指定版本的数据
        const response = await fetch(`https://api.github.com/gists/${gistId}/${version}`, {
            headers: {
                'Authorization': `token ${githubToken}`,
                'Accept': 'application/vnd.github.v3+json'
            }
        });
        
        if (!response.ok) {
            throw new Error('获取版本数据失败');
        }
        
        const versionGist = await response.json();
        const dataFile = versionGist.files['data.json'];
        
        if (!dataFile) {
            throw new Error('版本数据文件不存在');
        }
        
        const versionData = JSON.parse(dataFile.content);
        
        // 恢复数据
        folders = versionData.folders || [];
        sentences = versionData.sentences || [];
        nextFolderId = versionData.nextFolderId || 1;
        nextSentenceId = versionData.nextSentenceId || 1;
        
        // 保存到本地
        saveToLocalStorage();
        
        // 更新界面
        updateFolderTree();
        currentSentenceIndex = 0;
        if (sentences.length > 0) {
            displaySentence(0);
        } else {
            clearSentenceDisplay();
        }
        
        // 上传恢复的数据作为新版本
        await uploadToCloud();
        
        updateSyncStatus('已连接', '');
        hideVersionHistory();
        showSuccessMessage(`已恢复到版本 ${version.substring(0, 8)}`);
        
    } catch (error) {
        updateSyncStatus('恢复失败', 'disconnected');
        alert('恢复版本失败：' + error.message);
    }
}

// 显示版本变化详情
async function showVersionChanges(version, versionIndex) {
    const changesDiv = document.getElementById(`changes-${version}`);
    const changesContent = changesDiv.querySelector('.changes-content');
    
    if (changesDiv.style.display === 'block') {
        changesDiv.style.display = 'none';
        return;
    }
    
    changesDiv.style.display = 'block';
    changesContent.innerHTML = '<p class="loading">正在加载变化详情...</p>';
    
    try {
        // 获取当前版本数据
        const currentResponse = await fetch(`https://api.github.com/gists/${gistId}/${version}`, {
            headers: {
                'Authorization': `token ${githubToken}`,
                'Accept': 'application/vnd.github.v3+json'
            }
        });
        
        if (!currentResponse.ok) {
            throw new Error('获取版本数据失败');
        }
        
        const currentVersionGist = await currentResponse.json();
        const currentData = JSON.parse(currentVersionGist.files['data.json'].content);
        
        // 获取上一个版本数据进行对比
        const commitsResponse = await fetch(`https://api.github.com/gists/${gistId}/commits`, {
            headers: {
                'Authorization': `token ${githubToken}`,
                'Accept': 'application/vnd.github.v3+json'
            }
        });
        
        const commits = await commitsResponse.json();
        let previousData = null;
        
        if (versionIndex < commits.length - 1) {
            const previousVersion = commits[versionIndex + 1].version;
            const previousResponse = await fetch(`https://api.github.com/gists/${gistId}/${previousVersion}`, {
                headers: {
                    'Authorization': `token ${githubToken}`,
                    'Accept': 'application/vnd.github.v3+json'
                }
            });
            
            if (previousResponse.ok) {
                const previousVersionGist = await previousResponse.json();
                previousData = JSON.parse(previousVersionGist.files['data.json'].content);
            }
        }
        
        // 分析数据变化
        const changes = analyzeDataChanges(previousData, currentData);
        
        // 渲染变化详情
        changesContent.innerHTML = renderChanges(changes, currentData, previousData);
        
    } catch (error) {
        changesContent.innerHTML = `<p class="error">加载失败: ${error.message}</p>`;
    }
}

// 分析数据变化
function analyzeDataChanges(previousData, currentData) {
    const changes = {
        folders: { added: [], removed: [], modified: [] },
        sentences: { added: [], removed: [], modified: [] }
    };
    
    if (!previousData) {
        // 如果没有上一版本，显示当前版本的所有数据
        changes.folders.added = currentData.folders || [];
        changes.sentences.added = currentData.sentences || [];
        return changes;
    }
    
    const prevFolders = previousData.folders || [];
    const currFolders = currentData.folders || [];
    const prevSentences = previousData.sentences || [];
    const currSentences = currentData.sentences || [];
    
    // 分析文件夹变化
    const prevFolderMap = new Map(prevFolders.map(f => [f.id, f]));
    const currFolderMap = new Map(currFolders.map(f => [f.id, f]));
    
    // 新增的文件夹
    currFolders.forEach(folder => {
        if (!prevFolderMap.has(folder.id)) {
            changes.folders.added.push(folder);
        } else {
            const prevFolder = prevFolderMap.get(folder.id);
            if (prevFolder.name !== folder.name) {
                changes.folders.modified.push({
                    ...folder,
                    oldName: prevFolder.name
                });
            }
        }
    });
    
    // 删除的文件夹
    prevFolders.forEach(folder => {
        if (!currFolderMap.has(folder.id)) {
            changes.folders.removed.push(folder);
        }
    });
    
    // 分析句子变化
    const prevSentenceMap = new Map(prevSentences.map(s => [s.id, s]));
    const currSentenceMap = new Map(currSentences.map(s => [s.id, s]));
    
    // 新增的句子
    currSentences.forEach(sentence => {
        if (!prevSentenceMap.has(sentence.id)) {
            changes.sentences.added.push(sentence);
        } else {
            const prevSentence = prevSentenceMap.get(sentence.id);
            if (JSON.stringify(prevSentence) !== JSON.stringify(sentence)) {
                changes.sentences.modified.push({
                    ...sentence,
                    oldSentence: prevSentence
                });
            }
        }
    });
    
    // 删除的句子
    prevSentences.forEach(sentence => {
        if (!currSentenceMap.has(sentence.id)) {
            changes.sentences.removed.push(sentence);
        }
    });
    
    return changes;
}

// 渲染变化详情
function renderChanges(changes, currentData, previousData) {
    let html = '<div class="changes-summary">';
    
    // 文件夹变化
    if (changes.folders.added.length > 0) {
        html += '<div class="change-section">';
        html += '<h5 class="change-title added">📁 新增文件夹</h5>';
        changes.folders.added.forEach(folder => {
            html += `<div class="change-item added">+ ${folder.name}</div>`;
        });
        html += '</div>';
    }
    
    if (changes.folders.removed.length > 0) {
        html += '<div class="change-section">';
        html += '<h5 class="change-title removed">📁 删除文件夹</h5>';
        changes.folders.removed.forEach(folder => {
            html += `<div class="change-item removed">- ${folder.name}</div>`;
        });
        html += '</div>';
    }
    
    if (changes.folders.modified.length > 0) {
        html += '<div class="change-section">';
        html += '<h5 class="change-title modified">📁 修改文件夹</h5>';
        changes.folders.modified.forEach(folder => {
            html += `<div class="change-item modified">~ ${folder.oldName} → ${folder.name}</div>`;
        });
        html += '</div>';
    }
    
    // 句子变化
    if (changes.sentences.added.length > 0) {
        html += '<div class="change-section">';
        html += '<h5 class="change-title added">📝 新增句子</h5>';
        changes.sentences.added.forEach(sentence => {
            const folderName = currentData.folders?.find(f => f.id === sentence.folderId)?.name || '未分类';
            html += `<div class="change-item added">+ [${folderName}] ${sentence.text.substring(0, 30)}${sentence.text.length > 30 ? '...' : ''}</div>`;
        });
        html += '</div>';
    }
    
    if (changes.sentences.removed.length > 0) {
        html += '<div class="change-section">';
        html += '<h5 class="change-title removed">📝 删除句子</h5>';
        changes.sentences.removed.forEach(sentence => {
            const folderName = (previousData?.folders || currentData.folders)?.find(f => f.id === sentence.folderId)?.name || '未分类';
            html += `<div class="change-item removed">- [${folderName}] ${sentence.text.substring(0, 30)}${sentence.text.length > 30 ? '...' : ''}</div>`;
        });
        html += '</div>';
    }
    
    if (changes.sentences.modified.length > 0) {
        html += '<div class="change-section">';
        html += '<h5 class="change-title modified">📝 修改句子</h5>';
        changes.sentences.modified.forEach(sentence => {
            const folderName = currentData.folders?.find(f => f.id === sentence.folderId)?.name || '未分类';
            html += `<div class="change-item modified">`;
            html += `<div class="change-detail">~ [${folderName}] ${sentence.oldSentence.text.substring(0, 30)}${sentence.oldSentence.text.length > 30 ? '...' : ''}</div>`;
            html += `<div class="change-detail">→ ${sentence.text.substring(0, 30)}${sentence.text.length > 30 ? '...' : ''}</div>`;
            html += `</div>`;
        });
        html += '</div>';
    }
    
    if (html === '<div class="changes-summary">') {
        html += '<p class="no-changes">此版本没有数据变化</p>';
    }
    
    html += '</div>';
    return html;
}

// 修改saveToLocalStorage函数，添加自动云同步
const originalSaveToLocalStorage = saveToLocalStorage;
saveToLocalStorage = function() {
    originalSaveToLocalStorage();
    
    // 如果启用了云同步，自动上传
    if (cloudSyncEnabled && !syncInProgress) {
        uploadToCloud().catch(error => {
            console.warn('自动云同步失败:', error);
        });
    }
};

// 显示成功消息
function showSuccessMessage(message) {
    // 创建消息元素
    const messageDiv = document.createElement('div');
    messageDiv.className = 'success-message';
    messageDiv.textContent = message;
    
    // 添加样式
    messageDiv.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: #4CAF50;
        color: white;
        padding: 12px 20px;
        border-radius: 4px;
        box-shadow: 0 2px 8px rgba(0,0,0,0.2);
        z-index: 10000;
        font-size: 14px;
        opacity: 0;
        transform: translateX(100%);
        transition: all 0.3s ease;
    `;
    
    document.body.appendChild(messageDiv);
    
    // 显示动画
    setTimeout(() => {
        messageDiv.style.opacity = '1';
        messageDiv.style.transform = 'translateX(0)';
    }, 10);
    
    // 3秒后自动消失
    setTimeout(() => {
        messageDiv.style.opacity = '0';
        messageDiv.style.transform = 'translateX(100%)';
        setTimeout(() => {
            if (messageDiv.parentNode) {
                messageDiv.parentNode.removeChild(messageDiv);
            }
        }, 300);
    }, 3000);
}

// 导出图片相关功能
function exportImage() {
    if (sentences.length === 0) {
        alert('没有句子可以导出');
        return;
    }
    
    document.getElementById('exportModal').style.display = 'block';
    updatePreview();
}

function updatePreview() {
    const mode = document.querySelector('input[name="exportMode"]:checked').value;
    const preview = document.getElementById('exportPreview');
    
    if (mode === 'card') {
        preview.innerHTML = generateCardHTML();
    } else {
        preview.innerHTML = generateLongImageHTML();
    }
}

function generateCardHTML() {
    // 只显示当前编辑的句子
    if (currentSentenceIndex < 0 || currentSentenceIndex >= sentences.length) {
        return '<div class="export-card"><p>请先选择一个句子</p></div>';
    }
    
    const sentence = sentences[currentSentenceIndex];
    
    // 创建临时元素来生成标记后的句子
    const tempElement = document.createElement('div');
    tempElement.textContent = sentence.text;
    if (sentence.marks && sentence.marks.length > 0) {
        applyMarks(tempElement, sentence.marks);
    }
    const markedSentence = tempElement.innerHTML;
    
    return `
        <div class="export-card">
            <div class="card-header">日语学习工具</div>
            <div class="card-content">
                <div class="sentence-section">
                    <div class="section-title">原句</div>
                    <div class="sentence-text">${sentence.text}</div>
                </div>
                <div class="sentence-section">
                    <div class="section-title">标记分析</div>
                    <div class="sentence-text">${markedSentence}</div>
                </div>
                <div class="notes-container">
                    <div class="vocabulary">
                        <div class="section-title">单词笔记</div>
                        <div>${formatVocabularyForExport(sentence.vocabulary)}</div>
                    </div>
                    <div class="grammar">
                        <div class="section-title">语法笔记</div>
                        <div>${sentence.grammar ? sentence.grammar.replace(/\n/g, '<br>') : '暂无语法笔记'}</div>
                    </div>
                </div>
            </div>
        </div>
    `;
}

function generateLongImageHTML() {
    // 只显示当前编辑的句子
    if (currentSentenceIndex < 0 || currentSentenceIndex >= sentences.length) {
        return '<div class="long-image"><p>请先选择一个句子</p></div>';
    }
    
    const sentence = sentences[currentSentenceIndex];
    
    // 创建临时元素来生成标记后的句子
    const tempElement = document.createElement('div');
    tempElement.textContent = sentence.text;
    if (sentence.marks && sentence.marks.length > 0) {
        applyMarks(tempElement, sentence.marks);
    }
    const markedSentence = tempElement.innerHTML;
    
    return `
        <div class="long-image mobile-optimized">
            <div class="mobile-header">
                <h2>日语学习工具</h2>
                <div class="sentence-number">${new Date().toLocaleDateString('zh-CN')}</div>
            </div>
            
            <div class="mobile-sentence-block">
                <!-- 原句 -->
                <div class="mobile-section">
                    <div class="mobile-section-title">原句</div>
                    <div class="mobile-original-sentence">${sentence.text}</div>
                </div>
                
                <!-- 标记后的句子 -->
                <div class="mobile-section">
                    <div class="mobile-section-title">标记分析</div>
                    <div class="mobile-marked-sentence">${markedSentence}</div>
                </div>
                
                <!-- 单词表 -->
                <div class="mobile-section">
                    <div class="mobile-section-title">单词笔记</div>
                    <div class="mobile-vocabulary">
                        ${formatVocabularyForExport(sentence.vocabulary)}
                    </div>
                </div>
                
                <!-- 语法表 -->
                <div class="mobile-section">
                    <div class="mobile-section-title">语法笔记</div>
                    <div class="mobile-grammar">
                        ${sentence.grammar ? sentence.grammar.replace(/\n/g, '<br>') : '暂无语法笔记'}
                    </div>
                </div>
            </div>
            
            <div class="mobile-footer">
                <div class="app-signature">日语学习工具 - 生成于 ${new Date().toLocaleDateString('zh-CN')}</div>
            </div>
        </div>
    `;
}

function downloadImage() {
    const preview = document.getElementById('exportPreview');
    const mode = document.querySelector('input[name="exportMode"]:checked').value;
    
    // 保存当前滚动位置
    const originalScrollTop = window.pageYOffset || document.documentElement.scrollTop;
    const originalScrollLeft = window.pageXOffset || document.documentElement.scrollLeft;
    
    // 滚动到页面顶部确保完整截图
    window.scrollTo(0, 0);
    
    // 等待滚动完成后再截图
    setTimeout(() => {
        const canvasOptions = {
            backgroundColor: '#ffffff',
            scale: 2,
            useCORS: true,
            allowTaint: true,
            logging: false,
            removeContainer: true,
            ignoreElements: function(element) {
                // 忽略滚动条等不需要的元素
                return element.tagName === 'SCROLLBAR';
            }
        };
        
        // 如果是长图模式，设置固定宽度
        if (mode === 'long') {
            canvasOptions.width = 430;
            canvasOptions.windowWidth = 430;
        }
        
        html2canvas(preview, canvasOptions).then(canvas => {
            // 恢复原始滚动位置
            window.scrollTo(originalScrollLeft, originalScrollTop);
            
            const link = document.createElement('a');
            link.download = `japanese-learning-${new Date().toISOString().split('T')[0]}.png`;
            link.href = canvas.toDataURL();
            link.click();
            
            closeModal();
            showSuccessMessage('图片导出成功！');
        }).catch(error => {
            // 恢复原始滚动位置
            window.scrollTo(originalScrollLeft, originalScrollTop);
            console.error('导出失败:', error);
            alert('导出失败，请重试');
        });
    }, 100);
}

function closeModal() {
    document.getElementById('exportModal').style.display = 'none';
}

// 显示快捷键帮助
function showKeyboardShortcuts() {
    alert(`快捷键说明：\n\n` +
          `文本选择：鼠标拖拽选择文本\n` +
          `标记语法：选择文本后点击对应的语法按钮\n` +
          `标记小句：选择文本后点击对应的颜色按钮\n` +
          `清除标记：点击"清除标记"按钮\n` +
          `保存：标记后自动保存\n` +
          `导出：点击"导出JSON"或"生成长图"按钮`);
}

// 点击模态框外部关闭
window.onclick = function(event) {
    const modal = document.getElementById('exportModal');
    if (event.target === modal) {
        closeModal();
    }
};

// 格式化vocabulary用于导出
function formatVocabularyForExport(vocabularyArray) {
    if (!vocabularyArray || vocabularyArray.length === 0) {
        return '暂无单词笔记';
    }
    
    let html = '<div class="export-vocabulary-table">';
    
    vocabularyArray.forEach((vocab, index) => {
        html += `
            <div class="export-vocab-item">
                <div class="export-vocab-line">
                    <span class="export-vocab-kanji">${vocab.kanji || ''}</span>
                    <span class="export-vocab-kana">${vocab.kana ? '（' + vocab.kana + '）' : ''}</span>
                    <span class="export-vocab-pos">${vocab.partOfSpeech ? '[' + vocab.partOfSpeech + ']' : ''}</span>
                    <span class="export-vocab-translation">${vocab.translation ? ' - ' + vocab.translation : ''}</span>
                </div>
                ${vocab.memoryTip ? '<div class="export-vocab-memory">💡 ' + vocab.memoryTip + '</div>' : ''}
            </div>
        `;
    });
    
    html += '</div>';
    return html;
}

// Vocabulary表格相关函数
function renderVocabularyTable(vocabularyArray) {
    const container = document.getElementById('vocabulary-table-container');
    const emptyState = document.getElementById('vocabulary-empty-state');
    
    // 如果元素不存在，直接返回
    if (!container || !emptyState) {
        console.warn('Vocabulary container elements not found');
        return;
    }
    
    // 确保vocabularyArray是数组
    if (!Array.isArray(vocabularyArray) || vocabularyArray.length === 0) {
        container.innerHTML = '';
        emptyState.style.display = 'block';
        return;
    }
    
    emptyState.style.display = 'none';
    
    let listHTML = '';
    
    vocabularyArray.forEach((vocab, index) => {
        listHTML += `
            <div class="vocabulary-item" data-index="${index}" onclick="toggleVocabularyItem(this)">
                <div class="vocabulary-content">
                    <div class="vocab-main-line">
                        <span class="vocab-kanji">${vocab.kanji || ''}</span>
                        <span class="vocab-kana">${vocab.kana ? '（' + vocab.kana + '）' : ''}</span>
                        <span class="vocab-pos">${vocab.partOfSpeech ? '[' + vocab.partOfSpeech + ']' : ''}</span>
                        <span class="vocab-translation">${vocab.translation ? ' - ' + vocab.translation : ''}</span>
                    </div>
                    ${vocab.memoryTip ? '<div class="vocab-memory">💡 ' + vocab.memoryTip + '</div>' : ''}
                </div>
                <div class="vocabulary-actions">
                    <button class="vocab-edit-btn" onclick="event.stopPropagation(); editVocabularyItem(${index})" title="编辑">✏️</button>
                    <button class="vocab-delete-btn" onclick="event.stopPropagation(); removeVocabularyItem(${index})" title="删除">🗑️</button>
                </div>
            </div>
        `;
    });
    
    container.innerHTML = listHTML;
}

function addVocabularyItem() {
    if (currentSentenceIndex === -1) {
        alert('请先选择一个句子');
        return;
    }
    
    const sentence = sentences[currentSentenceIndex];
    if (!sentence.vocabulary || !Array.isArray(sentence.vocabulary)) {
        sentence.vocabulary = [];
    }
    
    sentence.vocabulary.push({
        kanji: '',
        kana: '',
        partOfSpeech: '',
        translation: '',
        memoryTip: ''
    });
    
    renderVocabularyTable(sentence.vocabulary);
    saveToLocalStorage();
}

function removeVocabularyItem(index) {
    if (currentSentenceIndex === -1) return;
    
    const sentence = sentences[currentSentenceIndex];
    if (sentence.vocabulary && sentence.vocabulary.length > index) {
        sentence.vocabulary.splice(index, 1);
        renderVocabularyTable(sentence.vocabulary);
        saveToLocalStorage();
    }
}

// 全局变量用于存储当前编辑的单词索引
let currentEditingVocabIndex = -1;

// 编辑单词项
function editVocabularyItem(index) {
    if (currentSentenceIndex === -1) return;
    
    const sentence = sentences[currentSentenceIndex];
    if (!sentence.vocabulary || sentence.vocabulary.length <= index) return;
    
    currentEditingVocabIndex = index;
    const vocab = sentence.vocabulary[index];
    
    // 填充表单
    document.getElementById('editKanji').value = vocab.kanji || '';
    document.getElementById('editKana').value = vocab.kana || '';
    document.getElementById('editPartOfSpeech').value = vocab.partOfSpeech || '';
    document.getElementById('editTranslation').value = vocab.translation || '';
    document.getElementById('editMemoryTip').value = vocab.memoryTip || '';
    
    // 显示模态框
    document.getElementById('vocabularyEditModal').style.display = 'block';
}

// 关闭单词编辑模态框
function closeVocabularyEditModal() {
    document.getElementById('vocabularyEditModal').style.display = 'none';
    currentEditingVocabIndex = -1;
}

// 保存单词编辑
function saveVocabularyEdit() {
    if (currentSentenceIndex === -1 || currentEditingVocabIndex === -1) return;
    
    const sentence = sentences[currentSentenceIndex];
    if (!sentence.vocabulary || sentence.vocabulary.length <= currentEditingVocabIndex) return;
    
    // 获取表单数据
    const kanji = document.getElementById('editKanji').value.trim();
    const kana = document.getElementById('editKana').value.trim();
    const partOfSpeech = document.getElementById('editPartOfSpeech').value.trim();
    const translation = document.getElementById('editTranslation').value.trim();
    const memoryTip = document.getElementById('editMemoryTip').value.trim();
    
    // 更新数据
    sentence.vocabulary[currentEditingVocabIndex] = {
        kanji: kanji,
        kana: kana,
        partOfSpeech: partOfSpeech,
        translation: translation,
        memoryTip: memoryTip
    };
    
    // 保存到本地存储
    saveToLocalStorage();
    
    // 重新渲染vocabulary表格
    renderVocabularyTable(sentence.vocabulary);
    
    // 关闭模态框
    closeVocabularyEditModal();
}

// 切换单词项的激活状态
function toggleVocabularyItem(element) {
    // 移除其他所有active状态
    document.querySelectorAll('.vocabulary-item.active').forEach(item => {
        if (item !== element) {
            item.classList.remove('active');
        }
    });
    
    // 切换当前元素的active状态
    element.classList.toggle('active');
}