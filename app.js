// TheVault Main Application
class VaultApp {
    constructor() {
        this.currentView = 'grid'; // grid or list
        this.selectedItems = new Set();
        this.contextMenuItem = null;

        this.init();
    }

    init() {
        this.setupEventListeners();
        this.renderCurrentPath();
        this.updateStorageInfo();
        this.renderActivityLog();
    }

    setupEventListeners() {
        // Upload button
        document.getElementById('uploadBtn').addEventListener('click', () => {
            document.getElementById('fileInput').click();
        });

        // File input change
        document.getElementById('fileInput').addEventListener('change', (e) => {
            this.handleFileUpload(e.target.files);
            e.target.value = ''; // Reset input
        });

        // New folder button
        document.getElementById('newFolderBtn').addEventListener('click', () => {
            this.createNewFolder();
        });

        // Toggle view
        document.getElementById('toggleView').addEventListener('click', () => {
            this.toggleView();
        });

        // Toggle activity log
        document.getElementById('toggleActivityLog').addEventListener('click', () => {
            this.toggleActivityLog();
        });

        // Close activity log
        document.getElementById('closeActivityLog').addEventListener('click', () => {
            this.toggleActivityLog();
        });

        // Search
        document.getElementById('searchInput').addEventListener('input', (e) => {
            this.handleSearch(e.target.value);
        });

        // Sort
        document.getElementById('sortSelect').addEventListener('change', (e) => {
            this.handleSort(e.target.value);
        });

        // Drag and drop
        this.setupDragAndDrop();

        // Context menu
        this.setupContextMenu();

        // Click outside to close context menu
        document.addEventListener('click', (e) => {
            if (!e.target.closest('.context-menu')) {
                this.closeContextMenu();
            }
        });

        // Breadcrumb navigation
        document.getElementById('breadcrumb').addEventListener('click', (e) => {
            const item = e.target.closest('.breadcrumb-item');
            if (item) {
                e.preventDefault();
                const path = item.dataset.path;
                this.navigateToPath(path);
            }
        });
    }

    setupDragAndDrop() {
        const dropZone = document.body;
        const overlay = document.getElementById('dropZoneOverlay');

        ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
            dropZone.addEventListener(eventName, (e) => {
                e.preventDefault();
                e.stopPropagation();
            });
        });

        dropZone.addEventListener('dragenter', () => {
            overlay.classList.add('active');
        });

        dropZone.addEventListener('dragleave', (e) => {
            if (e.target === overlay) {
                overlay.classList.remove('active');
            }
        });

        dropZone.addEventListener('drop', (e) => {
            overlay.classList.remove('active');
            const files = e.dataTransfer.files;
            if (files.length > 0) {
                this.handleFileUpload(files);
            }
        });
    }

    setupContextMenu() {
        const contextMenu = document.getElementById('contextMenu');
        const fileGrid = document.getElementById('fileGrid');

        fileGrid.addEventListener('contextmenu', (e) => {
            const fileItem = e.target.closest('.file-item');
            if (fileItem) {
                e.preventDefault();
                this.contextMenuItem = fileItem.dataset.id;
                this.showContextMenu(e.pageX, e.pageY);
            }
        });

        contextMenu.addEventListener('click', (e) => {
            const action = e.target.closest('.context-item')?.dataset.action;
            if (action) {
                this.handleContextAction(action);
                this.closeContextMenu();
            }
        });
    }

    showContextMenu(x, y) {
        const menu = document.getElementById('contextMenu');
        menu.classList.add('active');
        menu.style.left = `${x}px`;
        menu.style.top = `${y}px`;
    }

    closeContextMenu() {
        document.getElementById('contextMenu').classList.remove('active');
    }

    handleContextAction(action) {
        if (!this.contextMenuItem) return;

        const item = storage.getItemById(this.contextMenuItem);
        if (!item) return;

        switch (action) {
            case 'open':
                if (item.type === 'folder') {
                    const folderPath = item.path === '/' ? '/' + item.name : item.path + '/' + item.name;
                    this.navigateToPath(folderPath);
                } else {
                    this.openFile(item);
                }
                break;
            case 'download':
                if (item.type === 'file') {
                    this.downloadFile(item);
                }
                break;
            case 'rename':
                this.renameItem(item);
                break;
            case 'delete':
                this.deleteItem(item);
                break;
        }
    }

    async handleFileUpload(files) {
        const filesArray = Array.from(files);
        const filesData = [];

        for (const file of filesArray) {
            // For demonstration, we'll store small files as base64
            // Large files will just store metadata
            let content = null;
            let thumbnail = null;

            if (file.size < 1024 * 1024 * 5 && file.type.startsWith('image/')) {
                // Store small images (< 5MB) as base64
                content = await this.fileToBase64(file);
                thumbnail = content; // Use same as thumbnail
            }

            filesData.push({
                name: file.name,
                type: file.type,
                size: file.size,
                content: content,
                thumbnail: thumbnail
            });
        }

        storage.addFiles(filesData);

        if (filesArray.length === 1) {
            activityLogger.logUpload(filesArray[0].name, storage.getCurrentPath());
        } else {
            activityLogger.logMultipleUploads(filesArray.length, storage.getCurrentPath());
        }

        this.renderCurrentPath();
        this.updateStorageInfo();
        this.renderActivityLog();
    }

    fileToBase64(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = reject;
            reader.readAsDataURL(file);
        });
    }

    createNewFolder() {
        const name = prompt('Enter folder name:');
        if (name && name.trim()) {
            try {
                storage.createFolder(name.trim());
                activityLogger.logCreateFolder(name.trim(), storage.getCurrentPath());
                this.renderCurrentPath();
                this.updateStorageInfo();
                this.renderActivityLog();
            } catch (error) {
                alert(error.message);
            }
        }
    }

    deleteItem(item) {
        const confirmMsg = item.type === 'folder'
            ? `Delete folder "${item.name}" and all its contents?`
            : `Delete file "${item.name}"?`;

        if (confirm(confirmMsg)) {
            if (item.type === 'folder') {
                storage.deleteFolder(item.id);
            } else {
                storage.deleteFile(item.id);
            }

            activityLogger.logDelete(item.name, item.type);
            this.renderCurrentPath();
            this.updateStorageInfo();
            this.renderActivityLog();
        }
    }

    renameItem(item) {
        const newName = prompt(`Rename "${item.name}" to:`, item.name);
        if (newName && newName.trim() && newName !== item.name) {
            if (item.type === 'folder') {
                storage.renameFolder(item.id, newName.trim());
            } else {
                storage.renameFile(item.id, newName.trim());
            }

            activityLogger.logRename(item.name, newName.trim(), item.type);
            this.renderCurrentPath();
            this.renderActivityLog();
        }
    }

    openFile(file) {
        if (file.content && file.type.startsWith('image/')) {
            // Open image in new tab
            const win = window.open();
            win.document.write(`<img src="${file.content}" style="max-width:100%;">`);
        } else {
            alert(`File: ${file.name}\nType: ${file.type}\nSize: ${storage.formatFileSize(file.size)}\nAdded: ${storage.formatDate(file.dateAdded)}`);
        }
    }

    downloadFile(file) {
        if (file.content) {
            const link = document.createElement('a');
            link.href = file.content;
            link.download = file.name;
            link.click();
        } else {
            alert('File content not available for download (file too large for localStorage)');
        }
    }

    toggleView() {
        this.currentView = this.currentView === 'grid' ? 'list' : 'grid';
        const fileGrid = document.getElementById('fileGrid');

        if (this.currentView === 'list') {
            fileGrid.classList.add('list-view');
        } else {
            fileGrid.classList.remove('list-view');
        }
    }

    toggleActivityLog() {
        const panel = document.getElementById('activityPanel');
        const container = document.querySelector('.main-container');

        panel.classList.toggle('open');
        container.classList.toggle('activity-open');
    }

    navigateToPath(path) {
        storage.setCurrentPath(path);
        this.renderCurrentPath();
        this.updateBreadcrumb(path);
    }

    updateBreadcrumb(path) {
        const breadcrumb = document.getElementById('breadcrumb');
        breadcrumb.innerHTML = '';

        const parts = path.split('/').filter(p => p);

        // Always show root
        const rootLink = this.createBreadcrumbItem('My Vault', '/');
        breadcrumb.appendChild(rootLink);

        // Add path parts
        let currentPath = '';
        parts.forEach((part, index) => {
            currentPath += '/' + part;
            const link = this.createBreadcrumbItem(part, currentPath);
            breadcrumb.appendChild(link);
        });
    }

    createBreadcrumbItem(name, path) {
        const link = document.createElement('a');
        link.href = '#';
        link.className = 'breadcrumb-item';
        link.dataset.path = path;

        if (path === '/') {
            link.innerHTML = `
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path>
                </svg>
                ${name}
            `;
        } else {
            link.textContent = name;
        }

        return link;
    }

    handleSearch(query) {
        if (!query.trim()) {
            this.renderCurrentPath();
            return;
        }

        const results = storage.search(query);
        this.renderSearchResults(results);
    }

    renderSearchResults(results) {
        const fileGrid = document.getElementById('fileGrid');
        fileGrid.innerHTML = '';

        if (results.files.length === 0 && results.folders.length === 0) {
            fileGrid.innerHTML = `
                <div class="empty-state">
                    <svg class="empty-icon" width="80" height="80" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1">
                        <circle cx="11" cy="11" r="8"></circle>
                        <path d="m21 21-4.35-4.35"></path>
                    </svg>
                    <h3>No results found</h3>
                    <p>Try a different search term</p>
                </div>
            `;
            return;
        }

        // Render folders
        results.folders.forEach(folder => {
            fileGrid.appendChild(this.createFolderElement(folder));
        });

        // Render files
        results.files.forEach(file => {
            fileGrid.appendChild(this.createFileElement(file));
        });

        this.updateItemCount(results.files.length + results.folders.length);
    }

    handleSort(sortType) {
        const currentPath = storage.getCurrentPath();
        let files = storage.getFilesInPath(currentPath);
        let folders = storage.getFoldersInPath(currentPath);

        switch (sortType) {
            case 'name-asc':
                files.sort((a, b) => a.name.localeCompare(b.name));
                folders.sort((a, b) => a.name.localeCompare(b.name));
                break;
            case 'name-desc':
                files.sort((a, b) => b.name.localeCompare(a.name));
                folders.sort((a, b) => b.name.localeCompare(a.name));
                break;
            case 'date-desc':
                files.sort((a, b) => new Date(b.dateAdded) - new Date(a.dateAdded));
                folders.sort((a, b) => new Date(b.dateCreated) - new Date(a.dateCreated));
                break;
            case 'date-asc':
                files.sort((a, b) => new Date(a.dateAdded) - new Date(b.dateAdded));
                folders.sort((a, b) => new Date(a.dateCreated) - new Date(b.dateCreated));
                break;
            case 'size-desc':
                files.sort((a, b) => b.size - a.size);
                break;
            case 'size-asc':
                files.sort((a, b) => a.size - b.size);
                break;
            case 'type':
                files.sort((a, b) => a.type.localeCompare(b.type));
                break;
        }

        this.renderItems(folders, files);
    }

    renderCurrentPath() {
        const currentPath = storage.getCurrentPath();
        const files = storage.getFilesInPath(currentPath);
        const folders = storage.getFoldersInPath(currentPath);

        this.updateBreadcrumb(currentPath);
        this.renderItems(folders, files);
    }

    renderItems(folders, files) {
        const fileGrid = document.getElementById('fileGrid');
        fileGrid.innerHTML = '';

        if (folders.length === 0 && files.length === 0) {
            fileGrid.innerHTML = `
                <div class="empty-state" id="emptyState">
                    <svg class="empty-icon" width="80" height="80" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1">
                        <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path>
                    </svg>
                    <h3>This folder is empty</h3>
                    <p>Upload files or create a folder to get started</p>
                </div>
            `;
            this.updateItemCount(0);
            return;
        }

        // Render folders first
        folders.forEach(folder => {
            fileGrid.appendChild(this.createFolderElement(folder));
        });

        // Then render files
        files.forEach(file => {
            fileGrid.appendChild(this.createFileElement(file));
        });

        this.updateItemCount(folders.length + files.length);
    }

    createFolderElement(folder) {
        const div = document.createElement('div');
        div.className = 'file-item';
        div.dataset.id = folder.id;
        div.dataset.type = 'folder';

        div.innerHTML = `
            <svg class="file-icon folder-icon" viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path>
            </svg>
            <div class="file-info">
                <div class="file-name">${folder.name}</div>
                <div class="file-meta">
                    <span>Folder</span>
                    <span>${storage.formatDate(folder.dateCreated)}</span>
                </div>
            </div>
        `;

        div.addEventListener('dblclick', () => {
            const folderPath = folder.path === '/' ? '/' + folder.name : folder.path + '/' + folder.name;
            this.navigateToPath(folderPath);
        });

        return div;
    }

    createFileElement(file) {
        const div = document.createElement('div');
        div.className = 'file-item';
        div.dataset.id = file.id;
        div.dataset.type = 'file';

        const iconSvg = this.getFileIconSvg(file.type);

        div.innerHTML = `
            ${file.thumbnail ?
                `<img src="${file.thumbnail}" class="file-icon" style="object-fit: cover; border-radius: 8px;">` :
                `<svg class="file-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    ${iconSvg}
                </svg>`
            }
            <div class="file-info">
                <div class="file-name">${file.name}</div>
                <div class="file-meta">
                    <span>${storage.formatFileSize(file.size)}</span>
                    <span>${storage.formatDate(file.dateAdded)}</span>
                </div>
            </div>
        `;

        div.addEventListener('dblclick', () => {
            this.openFile(file);
        });

        return div;
    }

    getFileIconSvg(type) {
        if (type.startsWith('image/')) {
            return '<rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><polyline points="21 15 16 10 5 21"></polyline>';
        } else if (type.startsWith('video/')) {
            return '<polygon points="23 7 16 12 23 17 23 7"></polygon><rect x="1" y="5" width="15" height="14" rx="2" ry="2"></rect>';
        } else if (type.startsWith('audio/')) {
            return '<path d="M9 18V5l12-2v13"></path><circle cx="6" cy="18" r="3"></circle><circle cx="18" cy="16" r="3"></circle>';
        } else if (type === 'application/pdf') {
            return '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline>';
        } else {
            return '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline>';
        }
    }

    updateItemCount(count) {
        document.getElementById('itemCount').textContent = count === 1 ? '1 item' : `${count} items`;
    }

    updateStorageInfo() {
        const totalItems = storage.getTotalItemsCount();
        document.getElementById('storageText').textContent = totalItems === 1 ? '1 item stored' : `${totalItems} items stored`;

        // Simple visual representation (not actual storage usage)
        const percentage = Math.min(totalItems * 2, 100);
        document.getElementById('storageUsed').style.width = `${percentage}%`;
    }

    renderActivityLog() {
        const activities = activityLogger.getRecentActivities(20);
        const container = document.getElementById('activityContent');

        if (activities.length === 0) {
            container.innerHTML = '<div class="activity-empty"><p>No activity yet</p></div>';
            return;
        }

        container.innerHTML = '';
        activities.forEach(activity => {
            const div = document.createElement('div');
            div.className = `activity-item ${activity.action}`;

            div.innerHTML = `
                <div class="activity-action">${activityLogger.getActionDisplay(activity.action)}</div>
                <div class="activity-details"><strong>${activity.targetName}</strong> - ${activity.details}</div>
                <div class="activity-time">${activityLogger.formatTimestamp(activity.timestamp)}</div>
            `;

            container.appendChild(div);
        });
    }
}

// Initialize app when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    const app = new VaultApp();

    // Expose app globally for debugging
    window.vaultApp = app;
});
