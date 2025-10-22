<template>
  <h1>QR Scanner (Click to Capture)</h1>
  <QrScanner />
</template>

<script setup>
import QrScanner from './components/QrScanner.vue'
</script>

<style>
body { font-family: system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif; }
h1 { text-align: center; margin: 1rem 0; }
</style>
