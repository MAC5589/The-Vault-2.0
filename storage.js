// Storage Manager - Handles all localStorage operations
class StorageManager {
    constructor() {
        this.STORAGE_KEY = 'theVault_data';
        this.init();
    }

    init() {
        // Initialize storage if it doesn't exist
        if (!localStorage.getItem(this.STORAGE_KEY)) {
            this.saveData({
                files: [],
                folders: [
                    {
                        id: 'root',
                        name: 'My Vault',
                        path: '/',
                        dateCreated: new Date().toISOString(),
                        children: []
                    }
                ],
                currentPath: '/'
            });
        }
    }

    // Get all data
    getData() {
        const data = localStorage.getItem(this.STORAGE_KEY);
        return data ? JSON.parse(data) : null;
    }

    // Save all data
    saveData(data) {
        localStorage.setItem(this.STORAGE_KEY, JSON.stringify(data));
    }

    // Get files in current path
    getFilesInPath(path) {
        const data = this.getData();
        return data.files.filter(file => file.path === path);
    }

    // Get folders in current path
    getFoldersInPath(path) {
        const data = this.getData();
        return data.folders.filter(folder => {
            const folderPath = folder.path === '/' ? '/' + folder.name : folder.path + '/' + folder.name;
            const parentPath = path === '/' ? '/' : path + '/';
            return folderPath.startsWith(parentPath) &&
                folderPath !== path &&
                !folderPath.substring(parentPath.length).includes('/');
        });
    }

    // Add a file
    addFile(fileData) {
        const data = this.getData();
        const file = {
            id: this.generateId(),
            name: fileData.name,
            type: fileData.type,
            size: fileData.size,
            path: data.currentPath,
            dateAdded: new Date().toISOString(),
            content: fileData.content || null, // Base64 for small files or null for large
            thumbnail: fileData.thumbnail || null
        };
        data.files.push(file);
        this.saveData(data);
        return file;
    }

    // Add multiple files
    addFiles(filesData) {
        return filesData.map(fileData => this.addFile(fileData));
    }

    // Create a folder
    createFolder(name, path = null) {
        const data = this.getData();
        const folderPath = path || data.currentPath;

        // Check if folder already exists
        if (this.folderExists(name, folderPath)) {
            throw new Error('A folder with this name already exists');
        }

        const folder = {
            id: this.generateId(),
            name: name,
            path: folderPath,
            dateCreated: new Date().toISOString(),
            children: []
        };
        data.folders.push(folder);
        this.saveData(data);
        return folder;
    }

    // Check if folder exists
    folderExists(name, path) {
        const data = this.getData();
        return data.folders.some(folder =>
            folder.name === name && folder.path === path
        );
    }

    // Delete file
    deleteFile(fileId) {
        const data = this.getData();
        const fileIndex = data.files.findIndex(f => f.id === fileId);
        if (fileIndex !== -1) {
            const file = data.files[fileIndex];
            data.files.splice(fileIndex, 1);
            this.saveData(data);
            return file;
        }
        return null;
    }

    // Delete folder
    deleteFolder(folderId) {
        const data = this.getData();
        const folderIndex = data.folders.findIndex(f => f.id === folderId);
        if (folderIndex !== -1) {
            const folder = data.folders[folderIndex];
            const folderFullPath = folder.path === '/' ? '/' + folder.name : folder.path + '/' + folder.name;

            // Delete all files in folder
            data.files = data.files.filter(file => !file.path.startsWith(folderFullPath));

            // Delete all subfolders
            data.folders = data.folders.filter(f => {
                const fPath = f.path === '/' ? '/' + f.name : f.path + '/' + f.name;
                return !fPath.startsWith(folderFullPath);
            });

            this.saveData(data);
            return folder;
        }
        return null;
    }

    // Rename file
    renameFile(fileId, newName) {
        const data = this.getData();
        const file = data.files.find(f => f.id === fileId);
        if (file) {
            file.name = newName;
            this.saveData(data);
            return file;
        }
        return null;
    }

    // Rename folder
    renameFolder(folderId, newName) {
        const data = this.getData();
        const folder = data.folders.find(f => f.id === folderId);
        if (folder) {
            const oldFullPath = folder.path === '/' ? '/' + folder.name : folder.path + '/' + folder.name;
            folder.name = newName;
            const newFullPath = folder.path === '/' ? '/' + newName : folder.path + '/' + newName;

            // Update paths of all children
            data.files.forEach(file => {
                if (file.path.startsWith(oldFullPath)) {
                    file.path = file.path.replace(oldFullPath, newFullPath);
                }
            });

            data.folders.forEach(f => {
                if (f.path.startsWith(oldFullPath)) {
                    f.path = f.path.replace(oldFullPath, newFullPath);
                }
            });

            this.saveData(data);
            return folder;
        }
        return null;
    }

    // Get item by ID
    getItemById(id) {
        const data = this.getData();
        let item = data.files.find(f => f.id === id);
        if (item) return { ...item, type: 'file' };

        item = data.folders.find(f => f.id === id);
        if (item) return { ...item, type: 'folder' };

        return null;
    }

    // Set current path
    setCurrentPath(path) {
        const data = this.getData();
        data.currentPath = path;
        this.saveData(data);
    }

    // Get current path
    getCurrentPath() {
        const data = this.getData();
        return data.currentPath;
    }

    // Search files and folders
    search(query) {
        const data = this.getData();
        const lowQuery = query.toLowerCase();

        const files = data.files.filter(f => f.name.toLowerCase().includes(lowQuery));
        const folders = data.folders.filter(f => f.name.toLowerCase().includes(lowQuery) && f.id !== 'root');

        return { files, folders };
    }

    // Get total items count
    getTotalItemsCount() {
        const data = this.getData();
        return data.files.length + data.folders.length - 1; // Exclude root folder
    }

    // Generate unique ID
    generateId() {
        return 'item_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    }

    // Get file type icon
    getFileIcon(type) {
        const iconMap = {
            'image': 'image',
            'video': 'film',
            'audio': 'music',
            'pdf': 'file-text',
            'document': 'file-text',
            'spreadsheet': 'table',
            'archive': 'archive',
            'code': 'code'
        };

        if (type.startsWith('image/')) return iconMap.image;
        if (type.startsWith('video/')) return iconMap.video;
        if (type.startsWith('audio/')) return iconMap.audio;
        if (type === 'application/pdf') return iconMap.pdf;
        if (type.includes('document') || type.includes('word')) return iconMap.document;
        if (type.includes('sheet') || type.includes('excel')) return iconMap.spreadsheet;
        if (type.includes('zip') || type.includes('rar') || type.includes('7z')) return iconMap.archive;
        if (type.includes('javascript') || type.includes('python') || type.includes('java')) return iconMap.code;

        return 'file';
    }

    // Format file size
    formatFileSize(bytes) {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
    }

    // Format date
    formatDate(dateString) {
        const date = new Date(dateString);
        const now = new Date();
        const diff = now - date;
        const seconds = Math.floor(diff / 1000);
        const minutes = Math.floor(seconds / 60);
        const hours = Math.floor(minutes / 60);
        const days = Math.floor(hours / 24);

        if (days > 7) {
            return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
        } else if (days > 0) {
            return days === 1 ? '1 day ago' : `${days} days ago`;
        } else if (hours > 0) {
            return hours === 1 ? '1 hour ago' : `${hours} hours ago`;
        } else if (minutes > 0) {
            return minutes === 1 ? '1 minute ago' : `${minutes} minutes ago`;
        } else {
            return 'Just now';
        }
    }

    // Clear all data (for testing)
    clearAll() {
        localStorage.removeItem(this.STORAGE_KEY);
        this.init();
    }
}

// Export for use in app.js
const storage = new StorageManager();
