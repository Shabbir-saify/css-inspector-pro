// Running the extension a second time turns the inspector off
if (window.stopCssInspector) {
  window.stopCssInspector();
} else {
  let hoveredElement = null;
  let isModalOpen = false;

  // Everything we show lives in a Shadow DOM, so page CSS can't change it
  // and removing the host removes it all
  const host = document.createElement('div');
  host.style.cssText = 'all: initial; position: fixed; z-index: 2147483647;';
  const root = host.attachShadow({ mode: 'open' });
  document.documentElement.appendChild(host);

  // Create overlay for highlighting
  const overlay = document.createElement('div');
  overlay.id = 'css-inspector-overlay';
  overlay.style.cssText = `
    display: none;
    position: fixed;
    box-sizing: border-box;
    pointer-events: none;
    z-index: 999999;
    border: 2px solid #667eea;
    background: rgba(102, 126, 234, 0.1);
    transition: all 0.1s ease;
    box-shadow: 0 0 0 2px rgba(102, 126, 234, 0.3);
  `;
  root.appendChild(overlay);

  function toCamelCase(str) {
    return str.replace(/-([a-z])/g, (g) => g[1].toUpperCase());
  }

  // Ids, classes and CSS values come from the page, so never use them as HTML
  function escapeHtml(str) {
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  // Get only non-default, inline and stylesheet-defined styles
  function getAppliedStyles(element) {
    const computed = window.getComputedStyle(element);
    const styles = {};
    
    // Create a temporary element of the same type to compare defaults.
    // Page CSS doesn't apply inside our Shadow DOM, so it shows the browser defaults.
    // Custom elements use a span, so the page's own component code never runs.
    const tag = element.localName.includes('-') ? 'span' : element.localName;
    const temp = document.createElementNS(element.namespaceURI, tag);
    root.appendChild(temp);
    const defaultStyles = window.getComputedStyle(temp);

    // Borders, outlines and more follow the text color by default. Giving temp
    // the same color keeps them out of the list.
    const defaultColor = defaultStyles.color;
    temp.style.color = computed.color;
    
    // Get all CSS properties
    for (let i = 0; i < computed.length; i++) {
      const prop = computed[i];
      const value = computed.getPropertyValue(prop);
      const defaultValue = prop === 'color' ? defaultColor : defaultStyles.getPropertyValue(prop);
      
      // Skip if it's a CSS variable
      if (prop.startsWith('--')) continue;
      
      // Only include if different from default
      if (value && value !== defaultValue) {
        styles[toCamelCase(prop)] = value;
      }
    }
    
    temp.remove();
    return styles;
  }

  // Get element information
  function getElementInfo(element) {
    const rect = element.getBoundingClientRect();
    return {
      tag: element.localName,
      id: element.getAttribute('id') || null,
      classes: element.className ? Array.from(element.classList) : [],
      width: Math.round(rect.width),
      height: Math.round(rect.height),
      x: Math.round(rect.left + window.scrollX),
      y: Math.round(rect.top + window.scrollY)
    };
  }

  // Create modal
  function createModal(element) {
    if (isModalOpen) return;
    isModalOpen = true;

    const styles = getAppliedStyles(element);
    const info = getElementInfo(element);

    // Create JSON structure
    const jsonData = {
      element: info,
      styles: styles
    };

    const jsonString = JSON.stringify(jsonData, null, 2);

    const modal = document.createElement('div');
    modal.id = 'css-inspector-modal';
    modal.style.cssText = `
      position: fixed;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      width: 90%;
      max-width: 800px;
      max-height: 85vh;
      background: white;
      border-radius: 12px;
      box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
      z-index: 10000000;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      animation: modalSlideIn 0.3s ease;
    `;

    const backdrop = document.createElement('div');
    backdrop.id = 'css-inspector-backdrop';
    backdrop.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      background: rgba(0, 0, 0, 0.6);
      z-index: 9999999;
      backdrop-filter: blur(4px);
    `;

    // Modal header
    const header = document.createElement('div');
    header.style.cssText = `
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white;
      padding: 20px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);
    `;
    header.innerHTML = `
      <div>
        <h2 style="margin: 0; font-size: 20px; font-weight: 600;">🎨 CSS Inspector</h2>
        <p style="margin: 5px 0 0 0; font-size: 13px; opacity: 0.9;">${escapeHtml(info.tag + (info.id ? '#' + info.id : ''))} • ${Object.keys(styles).length} styles applied</p>
      </div>
      <div style="display: flex; gap: 10px;">
        <button id="css-copy-btn" style="
          padding: 8px 16px;
          background: rgba(255, 255, 255, 0.2);
          color: white;
          border: 1px solid rgba(255, 255, 255, 0.3);
          border-radius: 6px;
          cursor: pointer;
          font-size: 13px;
          font-weight: 500;
          transition: all 0.2s;
        ">📋 Copy JSON</button>
        <button id="css-close-btn" style="
          width: 32px;
          height: 32px;
          background: rgba(255, 255, 255, 0.2);
          color: white;
          border: 1px solid rgba(255, 255, 255, 0.3);
          border-radius: 6px;
          cursor: pointer;
          font-size: 18px;
          display: flex;
          align-items: center;
          justify-content: center;
          transition: all 0.2s;
        ">×</button>
      </div>
    `;

    // Element info section
    const infoSection = document.createElement('div');
    infoSection.style.cssText = `
      padding: 15px 20px;
      background: #f8f9fa;
      border-bottom: 1px solid #e9ecef;
      font-size: 13px;
      font-family: 'Courier New', monospace;
    `;
    infoSection.innerHTML = `
      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 10px;">
        <div><strong>Tag:</strong> ${escapeHtml(info.tag)}</div>
        <div><strong>ID:</strong> ${escapeHtml(info.id || 'none')}</div>
        <div><strong>Classes:</strong> ${escapeHtml(info.classes.join(', ') || 'none')}</div>
        <div><strong>Size:</strong> ${info.width}×${info.height}px</div>
        <div><strong>Position:</strong> (${info.x}, ${info.y})</div>
      </div>
    `;

    // JSON content
    const content = document.createElement('div');
    content.id = 'css-inspector-content';
    content.style.cssText = `
      flex: 1;
      overflow-y: auto;
      padding: 0;
      background: #1e1e1e;
    `;

    // Create syntax-highlighted JSON
    const pre = document.createElement('pre');
    pre.style.cssText = `
      margin: 0;
      padding: 20px;
      font-family: 'Courier New', Consolas, Monaco, monospace;
      font-size: 13px;
      line-height: 1.6;
      color: #d4d4d4;
      white-space: pre-wrap;
      word-wrap: break-word;
    `;

    // Simple JSON syntax highlighting
    const highlighted = escapeHtml(jsonString)
      .replace(/"([^"]+)":/g, '<span style="color: #9cdcfe;">"$1"</span>:')
      .replace(/: "((?:\\.|[^"\\])*)"/g, ': <span style="color: #ce9178;">"$1"</span>')
      .replace(/: (-?\d+\.?\d*)/g, ': <span style="color: #b5cea8;">$1</span>')
      .replace(/: (true|false|null)/g, ': <span style="color: #569cd6;">$1</span>')
      .replace(/\[/g, '<span style="color: #ffd700;">[</span>')
      .replace(/\]/g, '<span style="color: #ffd700;">]</span>')
      .replace(/{/g, '<span style="color: #ffd700;">{</span>')
      .replace(/}/g, '<span style="color: #ffd700;">}</span>');

    pre.innerHTML = highlighted;
    content.appendChild(pre);

    modal.appendChild(header);
    modal.appendChild(infoSection);
    modal.appendChild(content);

    // Add styles for animation
    const style = document.createElement('style');
    style.textContent = `
      @keyframes modalSlideIn {
        from {
          opacity: 0;
          transform: translate(-50%, -48%);
        }
        to {
          opacity: 1;
          transform: translate(-50%, -50%);
        }
      }
      #css-copy-btn:hover, #css-close-btn:hover {
        background: rgba(255, 255, 255, 0.3) !important;
        transform: translateY(-1px);
      }
      #css-inspector-content::-webkit-scrollbar {
        width: 10px;
      }
      #css-inspector-content::-webkit-scrollbar-track {
        background: #2d2d2d;
      }
      #css-inspector-content::-webkit-scrollbar-thumb {
        background: #555;
        border-radius: 5px;
      }
      #css-inspector-content::-webkit-scrollbar-thumb:hover {
        background: #666;
      }
    `;
    modal.appendChild(style);

    root.appendChild(backdrop);
    root.appendChild(modal);

    // Close handlers
    root.getElementById('css-close-btn').addEventListener('click', closeModal);
    backdrop.addEventListener('click', closeModal);

    // Copy handler
    const copyBtn = root.getElementById('css-copy-btn');
    copyBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(jsonString);
        copyBtn.textContent = '✓ Copied!';
        copyBtn.style.background = 'rgba(74, 222, 128, 0.3)';
      } catch {
        // Browsers only allow this on https and localhost
        copyBtn.textContent = 'Could not copy';
      }
      setTimeout(() => {
        copyBtn.textContent = '📋 Copy JSON';
        copyBtn.style.background = 'rgba(255, 255, 255, 0.2)';
      }, 2000);
    });
  }

  function closeModal() {
    root.getElementById('css-inspector-modal').remove();
    root.getElementById('css-inspector-backdrop').remove();
    isModalOpen = false;
  }

  function moveOverlay() {
    if (!hoveredElement) return;
    const rect = hoveredElement.getBoundingClientRect();

    overlay.style.top = rect.top + 'px';
    overlay.style.left = rect.left + 'px';
    overlay.style.width = rect.width + 'px';
    overlay.style.height = rect.height + 'px';
  }

  // Mouse move handler
  function handleMouseMove(e) {
    if (isModalOpen) return;

    hoveredElement = e.target;
    moveOverlay();
    overlay.style.display = 'block';
  }

  // Click handler
  function handleClick(e) {
    // Clicks inside our own UI must reach its buttons
    if (e.target === host) return;

    e.preventDefault();
    e.stopPropagation();
    overlay.style.display = 'none';
    createModal(e.target);
  }

  // ESC closes the modal. With no modal open, it turns the inspector off.
  function handleKeyDown(e) {
    if (e.key !== 'Escape') return;

    e.preventDefault();
    e.stopPropagation();
    if (isModalOpen) {
      closeModal();
    } else {
      stopInspector();
    }
  }

  function stopInspector() {
    document.removeEventListener('mousemove', handleMouseMove, true);
    document.removeEventListener('scroll', moveOverlay, true);
    document.removeEventListener('click', handleClick, true);
    document.removeEventListener('keydown', handleKeyDown, true);
    host.remove();
    window.stopCssInspector = null;
  }

  // Attach listeners
  document.addEventListener('mousemove', handleMouseMove, true);
  document.addEventListener('scroll', moveOverlay, true);
  document.addEventListener('click', handleClick, true);
  document.addEventListener('keydown', handleKeyDown, true);
  window.stopCssInspector = stopInspector;

  // Show notification
  const notification = document.createElement('div');
  notification.style.cssText = `
    position: fixed;
    top: 20px;
    right: 20px;
    padding: 15px 20px;
    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
    color: white;
    border-radius: 8px;
    box-shadow: 0 4px 15px rgba(0, 0, 0, 0.3);
    z-index: 10000001;
    pointer-events: none;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    font-size: 14px;
    font-weight: 500;
    animation: slideIn 0.3s ease;
  `;
  notification.textContent = '🎨 CSS Inspector Active - Click any element! Press Esc to stop.';
  
  const notifStyle = document.createElement('style');
  notifStyle.textContent = `
    @keyframes slideIn {
      from { transform: translateX(400px); opacity: 0; }
      to { transform: translateX(0); opacity: 1; }
    }
  `;
  root.appendChild(notifStyle);
  root.appendChild(notification);

  setTimeout(() => {
    notification.style.transition = 'all 0.3s ease';
    notification.style.transform = 'translateX(400px)';
    notification.style.opacity = '0';
    setTimeout(() => notification.remove(), 300);
  }, 3000);
}

// popup.js gets this value: true = on, false = off
Boolean(window.stopCssInspector);
