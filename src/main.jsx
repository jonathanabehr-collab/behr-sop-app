import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import LoginGate from './LoginGate.jsx'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <LoginGate title="SOP Library">
      <App />
    </LoginGate>
  </React.StrictMode>
)
