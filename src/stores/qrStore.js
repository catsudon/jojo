import { defineStore } from "pinia";

export const useQrStore = defineStore('qr', {
    state: () => ({
        lastScanned: null,
        history: []
    }),
    actions: {
        addScan(text) {
            this.lastScanned = text
            this.history.unshift({ text, at: new Date().toISOString()})
        }
    },
    clearHistory() {
      this.history = []
      this.lastScanned = null
    }
})