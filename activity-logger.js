// Activity Logger - Tracks all user actions with timestamps
class ActivityLogger {
    constructor() {
        this.ACTIVITY_KEY = 'theVault_activity';
        this.init();
    }

    init() {
        if (!localStorage.getItem(this.ACTIVITY_KEY)) {
            localStorage.setItem(this.ACTIVITY_KEY, JSON.stringify([]));
        }
    }

    // Get all activities
    getActivities() {
        const activities = localStorage.getItem(this.ACTIVITY_KEY);
        return activities ? JSON.parse(activities) : [];
    }

    // Save activities
    saveActivities(activities) {
        localStorage.setItem(this.ACTIVITY_KEY, JSON.stringify(activities));
    }

    // Log an activity
    log(action, targetName, details = '') {
        const activities = this.getActivities();
        const activity = {
            id: this.generateId(),
            action: action, // 'upload', 'delete', 'create_folder', 'rename', 'move'
            targetName: targetName,
            details: details,
            timestamp: new Date().toISOString()
        };

        // Add to beginning of array (most recent first)
        activities.unshift(activity);

        // Keep only last 100 activities to prevent storage bloat
        if (activities.length > 100) {
            activities.splice(100);
        }

        this.saveActivities(activities);
        return activity;
    }

    // Log file upload
    logUpload(fileName, path) {
        const details = path === '/' ? 'Added to root' : `Added to ${path}`;
        return this.log('upload', fileName, details);
    }

    // Log multiple file uploads
    logMultipleUploads(fileCount, path) {
        const details = path === '/' ? 'Added to root' : `Added to ${path}`;
        return this.log('upload', `${fileCount} files`, details);
    }

    // Log file deletion
    logDelete(itemName, itemType) {
        const details = itemType === 'folder' ? 'Folder and contents removed' : 'File removed';
        return this.log('delete', itemName, details);
    }

    // Log folder creation
    logCreateFolder(folderName, path) {
        const details = path === '/' ? 'Created in root' : `Created in ${path}`;
        return this.log('create_folder', folderName, details);
    }

    // Log rename
    logRename(oldName, newName, itemType) {
        const details = `Renamed ${itemType} to "${newName}"`;
        return this.log('rename', oldName, details);
    }

    // Log move
    logMove(itemName, fromPath, toPath) {
        const details = `Moved from ${fromPath} to ${toPath}`;
        return this.log('move', itemName, details);
    }

    // Get recent activities (limit)
    getRecentActivities(limit = 50) {
        const activities = this.getActivities();
        return activities.slice(0, limit);
    }

    // Filter activities by action type
    filterByAction(action) {
        const activities = this.getActivities();
        return activities.filter(a => a.action === action);
    }

    // Filter activities by date range
    filterByDateRange(startDate, endDate) {
        const activities = this.getActivities();
        return activities.filter(a => {
            const activityDate = new Date(a.timestamp);
            return activityDate >= startDate && activityDate <= endDate;
        });
    }

    // Clear all activities
    clearAll() {
        localStorage.setItem(this.ACTIVITY_KEY, JSON.stringify([]));
    }

    // Generate unique ID
    generateId() {
        return 'activity_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    }

    // Format timestamp for display
    formatTimestamp(timestamp) {
        const date = new Date(timestamp);
        const now = new Date();
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const yesterday = new Date(today);
        yesterday.setDate(yesterday.getDate() - 1);

        const activityDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());

        const timeStr = date.toLocaleTimeString('en-US', {
            hour: 'numeric',
            minute: '2-digit',
            hour12: true
        });

        if (activityDate.getTime() === today.getTime()) {
            return `Today at ${timeStr}`;
        } else if (activityDate.getTime() === yesterday.getTime()) {
            return `Yesterday at ${timeStr}`;
        } else {
            const dateStr = date.toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric',
                year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined
            });
            return `${dateStr} at ${timeStr}`;
        }
    }

    // Get activity action display name
    getActionDisplay(action) {
        const actionMap = {
            'upload': 'Uploaded',
            'delete': 'Deleted',
            'create_folder': 'Created Folder',
            'rename': 'Renamed',
            'move': 'Moved'
        };
        return actionMap[action] || action;
    }

    // Export activities as JSON
    exportAsJSON() {
        const activities = this.getActivities();
        const dataStr = JSON.stringify(activities, null, 2);
        const dataBlob = new Blob([dataStr], { type: 'application/json' });
        return URL.createObjectURL(dataBlob);
    }

    // Export activities as CSV
    exportAsCSV() {
        const activities = this.getActivities();
        let csv = 'Action,Target,Details,Timestamp\n';

        activities.forEach(activity => {
            const action = this.getActionDisplay(activity.action);
            const target = activity.targetName.replace(/,/g, '');
            const details = activity.details.replace(/,/g, '');
            const timestamp = new Date(activity.timestamp).toLocaleString();
            csv += `${action},${target},${details},${timestamp}\n`;
        });

        const dataBlob = new Blob([csv], { type: 'text/csv' });
        return URL.createObjectURL(dataBlob);
    }
}

// Export for use in app.js
const activityLogger = new ActivityLogger();
