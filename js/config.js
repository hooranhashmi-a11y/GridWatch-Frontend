// Backend URL. Locally it points at your own server; once deployed,
// replace the Render URL below with your real backend address.
const API = ['localhost', '127.0.0.1'].includes(location.hostname)
  ? 'http://localhost:5000'
  : 'https://gridwatch-backend-szzf.onrender.com';
