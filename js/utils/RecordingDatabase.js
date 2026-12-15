// js/utils/RecordingDatabase.js
// Utility for managing interview recordings in IndexedDB

class RecordingDatabase {
  constructor() {
    this.dbName = "InterviewPracticeDB";
    this.version = 2;
    this.db = null;
  }

  async init() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.dbName, this.version);

      request.onerror = () => reject(request.error);

      request.onsuccess = () => {
        this.db = request.result;
        resolve(this.db);
      };

      request.onupgradeneeded = (event) => {
        const db = event.target.result;

        // Create recordings object store on fresh installs
        if (!db.objectStoreNames.contains("recordings")) {
          const store = db.createObjectStore("recordings", {
            keyPath: "id",
            autoIncrement: true,
          });
          store.createIndex("timestamp", "timestamp", { unique: false });
          store.createIndex("question", "question", { unique: false });
          store.createIndex("categoryId", "categoryId", { unique: false });
          return;
        }

        // Existing install (v1 -> v2): keep the store and all records as-is,
        // just add the categoryId index if it is missing.
        const store = event.target.transaction.objectStore("recordings");
        if (!store.indexNames.contains("categoryId")) {
          store.createIndex("categoryId", "categoryId", { unique: false });
        }
      };
    });
  }

  async addRecording(recording) {
    if (!this.db) await this.init();

    // Convert Blob to ArrayBuffer for storage
    const arrayBuffer = await recording.videoBlob.arrayBuffer();

    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(["recordings"], "readwrite");
      const store = transaction.objectStore("recordings");

      const recordingData = {
        question: recording.question,
        categoryId: recording.categoryId || "uncategorised", // Old recordings stay untouched; new ones carry their category
        categoryLabel: recording.categoryLabel || "Uncategorised",
        transcript: recording.transcript,
        videoData: arrayBuffer, // Store as ArrayBuffer
        videoType: recording.videoBlob.type, // Store the MIME type
        timestamp: recording.timestamp || new Date().toISOString(),
        // Don't set ID - let IndexedDB auto-generate it
      };

      const request = store.add(recordingData);

      request.onsuccess = () => resolve(request.result); // This will be the auto-generated ID
      request.onerror = () => reject(request.error);
    });
  }

  async getRecording(id) {
    if (!this.db) await this.init();

    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(["recordings"], "readonly");
      const store = transaction.objectStore("recordings");

      const request = store.get(id);

      request.onsuccess = () => {
        const result = request.result;
        if (result) {
          // Convert ArrayBuffer back to Blob
          result.videoBlob = new Blob([result.videoData], {
            type: result.videoType,
          });
        }
        resolve(result);
      };
      request.onerror = () => reject(request.error);
    });
  }

  async getAllRecordings() {
    console.log("Getting recordings from DB");
    if (!this.db) await this.init();

    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(["recordings"], "readonly");
      const store = transaction.objectStore("recordings");

      const request = store.getAll();

      request.onsuccess = () => {
        const results = request.result;
        // Convert ArrayBuffers back to Blobs and sort by timestamp (oldest first)
        results.forEach((result) => {
          if (result.videoData) {
            result.videoBlob = new Blob([result.videoData], {
              type: result.videoType,
            });
          }
        });
        results.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
        resolve(results);
      };
      request.onerror = () => reject(request.error);
    });
  }

  // Store AI feedback on an existing recording record. Feedback is just an
  // extra property, so no schema version bump is required.
  async saveFeedback(id, feedback) {
    if (!this.db) await this.init();

    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(["recordings"], "readwrite");
      const store = transaction.objectStore("recordings");

      const getRequest = store.get(id);

      getRequest.onsuccess = () => {
        const record = getRequest.result;
        if (!record) {
          reject(new Error("Recording not found"));
          return;
        }
        record.feedback = feedback;
        const putRequest = store.put(record);
        putRequest.onsuccess = () => resolve();
        putRequest.onerror = () => reject(putRequest.error);
      };
      getRequest.onerror = () => reject(getRequest.error);
    });
  }

  async deleteRecording(id) {
    if (!this.db) await this.init();

    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(["recordings"], "readwrite");
      const store = transaction.objectStore("recordings");

      const request = store.delete(id);

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  async clearAllRecordings() {
    if (!this.db) await this.init();

    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(["recordings"], "readwrite");
      const store = transaction.objectStore("recordings");

      const request = store.clear();

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }
}

// Export a singleton instance
export default new RecordingDatabase();
