/**
 * Search Optimizer - Popup Script
 * This script handles the interactive UI of the extension's popup,
 * including tab switching and filter management.
 */

document.addEventListener('DOMContentLoaded', async () => {
  const versionEl = document.getElementById('version');
  if (versionEl) versionEl.textContent = 'v' + chrome.runtime.getManifest().version;

  // --- Icons Definitions ---
  // SVG strings for eye icons used in the visibility toggles
  const EYE_OPEN = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>`;
  const EYE_CLOSED = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>`;

  // --- State Initialization ---
  // Fetching all stored settings from chrome.storage.local
  let store = await chrome.storage.local.get(null);
  let googleModules = store.googleModules || {};
  let hiddenTabs = store.hiddenTabs || {};
  let searchFilters = store.searchFilters || [];
  let blockedKeywords = store.blockedKeywords || [];
  let highlightFilters = store.highlightFilters || [];
  let highlightKeywords = store.highlightKeywords || [];

  // Sends a message to all open Google Search tabs to apply changes instantly
  const triggerLiveUpdate = async () => {
    const googlePatterns = [
      "*://*.google.com/search*",
      "*://*.google.de/search*",
      "*://*.google.at/search*",
      "*://*.google.ch/search*",
      "*://*.google.co.uk/search*",
      "*://*.google.fr/search*",
      "*://*.google.es/search*",
      "*://*.google.it/search*",
      "*://*.google.nl/search*",
      "*://*.google.be/search*"
    ];
    try {
      const tabs = await chrome.tabs.query({ url: googlePatterns });
      for (let t of tabs) {
        chrome.tabs.sendMessage(t.id, { action: "live_update" }).catch(() => {});
      }
    } catch (e) {
      console.error('[Search Optimizer] Error querying Google tabs:', e);
    }
  };

  // Saves all current settings from the UI to local storage
  const saveAll = async () => {
    await chrome.storage.local.set({
      infiniteScroll: document.getElementById('infinite-scroll').checked,
      advancedSearch: document.getElementById('advanced-search').checked,
      navBtnsEnabled: document.getElementById('nav-btns-enabled').checked,
      highlightEnabled: document.getElementById('highlight-enabled').checked,
      googleModules, 
      hiddenTabs, 
      searchFilters, 
      blockedKeywords,
      highlightFilters,
      highlightKeywords
    });
    await triggerLiveUpdate();
  };

  // --- UI Initialization ---
  
  // Load initial checkbox states from storage
  document.getElementById('infinite-scroll').checked = !!store.infiniteScroll;
  document.getElementById('advanced-search').checked = store.advancedSearch !== false;
  document.getElementById('nav-btns-enabled').checked = store.navBtnsEnabled !== false;
  document.getElementById('highlight-enabled').checked = !!store.highlightEnabled;

  // Master switch: while it is off Search Optimizer leaves Google's search pages untouched.
  const masterEnabled = document.getElementById('master-enabled');
  const offNote = document.getElementById('off-note');
  const renderEnabled = (on) => {
    masterEnabled.checked = on;
    document.body.classList.toggle('ext-off', !on);
    offNote.hidden = on;
    document.querySelectorAll('.tabs-nav, .tab-content').forEach(el => { el.inert = !on; });
  };
  renderEnabled(store.extensionEnabled !== false);
  masterEnabled.onchange = () => chrome.storage.local.set({ extensionEnabled: masterEnabled.checked });

  // Restore last active tab
  if (store.lastActiveTab) {
    const activeBtn = document.querySelector(`.tab-btn[data-tab="${store.lastActiveTab}"]`);
    if (activeBtn) {
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
      activeBtn.classList.add('active');
      const target = document.getElementById(store.lastActiveTab);
      if (target) target.classList.add('active');
    }
  }



  // --- Event Listeners: Navigation ---
  
  // Handle tab switching logic
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.onclick = async () => {
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
      btn.classList.add('active');
      const target = document.getElementById(btn.dataset.tab);
      if (target) target.classList.add('active');
      await chrome.storage.local.set({ lastActiveTab: btn.dataset.tab });
    };
  });

  // Handle collapsible sections (accordion-style)
  const setupColl = (hId, cId, aId) => {
    const h = document.getElementById(hId);
    const c = document.getElementById(cId);
    const a = document.getElementById(aId);
    if (h && c) {
        c.style.display = 'none'; // Default to collapsed
        // Make the header a real control: focusable, announced as expandable, usable with Enter/Space
        h.setAttribute('role', 'button');
        h.setAttribute('tabindex', '0');
        h.setAttribute('aria-expanded', 'false');
        h.onclick = () => {
          const isHidden = c.style.display === 'none';
          c.style.display = isHidden ? 'block' : 'none';
          h.setAttribute('aria-expanded', String(isHidden));
          // Rotate arrow icon based on state
          if (a) a.style.transform = isHidden ? 'rotate(90deg)' : 'rotate(0deg)';
        };
        h.onkeydown = (e) => {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); h.click(); }
        };
    }
  };
  
  // Initialize all collapsible sections
  setupColl('tabs-toggle', 'tabs-content', 'tabs-arrow');
  setupColl('modules-toggle', 'modules-content', 'modules-arrow');
  setupColl('block-domains-toggle', 'block-domains-content', 'block-domains-arrow');
  setupColl('keywords-toggle', 'keywords-content', 'keywords-arrow');
  setupColl('highlight-domains-toggle', 'highlight-domains-content', 'highlight-domains-arrow');
  setupColl('highlight-keywords-toggle', 'highlight-keywords-content', 'highlight-keywords-arrow');

  // --- Event Listeners: Google Modules & Visibility ---

  // Handle the "Unpack More" menu toggle
  const unpackMoreSwitch = document.getElementById('tab-unpack-more');
  if (unpackMoreSwitch) {
    unpackMoreSwitch.checked = !!hiddenTabs['unpack-more'];
    unpackMoreSwitch.onchange = async () => {
      hiddenTabs['unpack-more'] = unpackMoreSwitch.checked;
      await saveAll();
    };
  }

  // Updates the eye icon appearance based on visibility state
  const updateEye = (btn, hide) => { 
    btn.innerHTML = hide ? EYE_CLOSED : EYE_OPEN; 
    btn.classList.toggle('hidden', hide); 
  };
  
  // Initialize and handle clicks for all visibility toggle buttons (eye icons)
  document.querySelectorAll('.eye-btn').forEach(btn => {
    const key = btn.dataset.hide;
    if (!key) return;
    const actualKey = key.replace('mod-', '').replace('tab-', '');
    const obj = key.startsWith('mod-') ? googleModules : hiddenTabs;
    
    updateEye(btn, !!obj[actualKey]);
    
    btn.onclick = async () => {
      obj[actualKey] = !obj[actualKey];
      updateEye(btn, !!obj[actualKey]);
      await saveAll();
    };
  });

  // --- Event Listeners: Fun & External Links ---

  // Handle "Fun" buttons like "Barrel Roll" or external experiment links
  document.querySelectorAll('.fun-btn').forEach(btn => {
    btn.onclick = () => {
      const ext = btn.dataset.ext;
      const query = btn.dataset.q;
      const url = ext ? ext : `https://www.google.com/search?q=${encodeURIComponent(query)}`;
      chrome.tabs.create({ url });
    };
  });

  // --- Event Listeners: List Management (Filters & Keywords) ---

  // Renders a list of items (domains/keywords) with delete buttons
  const render = (list, elId) => {
    const el = document.getElementById(elId); 
    if (!el) return;
    el.innerHTML = '';

    // Create a copy of the list to iterate safely
    [...list].forEach((it) => {
      const li = document.createElement('li'); 
      li.textContent = it;

      const d = document.createElement('button'); 
      d.textContent = '✕';
      d.className = 'delete-btn';
      d.setAttribute('aria-label', `Remove ${it}`);
      d.title = 'Remove';
      
      // Delete logic using the value instead of index for robustness
      d.onclick = async (e) => {
        e.preventDefault();
        
        if (elId === 'site-list') {
            searchFilters = searchFilters.filter(domain => domain !== it);
            await saveAll();
            render(searchFilters, 'site-list');
        } else if (elId === 'keyword-list') {
            blockedKeywords = blockedKeywords.filter(kw => kw !== it);
            await saveAll();
            render(blockedKeywords, 'keyword-list');
        } else if (elId === 'highlight-site-list') {
            highlightFilters = highlightFilters.filter(domain => domain !== it);
            await saveAll();
            render(highlightFilters, 'highlight-site-list');
        } else if (elId === 'highlight-keyword-list') {
            highlightKeywords = highlightKeywords.filter(kw => kw !== it);
            await saveAll();
            render(highlightKeywords, 'highlight-keyword-list');
        }
      };

      li.appendChild(d); 
      el.appendChild(li);
    });
  };

  // Initial render of all filter and highlight lists
  render(searchFilters, 'site-list'); 
  render(blockedKeywords, 'keyword-list');
  render(highlightFilters, 'highlight-site-list');
  render(highlightKeywords, 'highlight-keyword-list');
  
  // Handle "Add" logic for all input types
  document.getElementById('add-btn').onclick = async () => {
    const i = document.getElementById('site-input');
    const val = i.value.trim().toLowerCase();
    if (val && !searchFilters.includes(val)) { 
      searchFilters.push(val); 
      i.value = ''; 
      await saveAll(); 
      render(searchFilters, 'site-list'); 
    }
  };
  
  document.getElementById('add-keyword-btn').onclick = async () => {
    const i = document.getElementById('keyword-input');
    const val = i.value.trim().toLowerCase();
    if (val && !blockedKeywords.includes(val)) { 
      blockedKeywords.push(val); 
      i.value = ''; 
      await saveAll(); 
      render(blockedKeywords, 'keyword-list'); 
    }
  };

  document.getElementById('add-highlight-btn').onclick = async () => {
    const i = document.getElementById('highlight-site-input');
    const val = i.value.trim().toLowerCase();
    if (val && !highlightFilters.includes(val)) { 
      highlightFilters.push(val); 
      i.value = ''; 
      await saveAll(); 
      render(highlightFilters, 'highlight-site-list'); 
    }
  };

  document.getElementById('add-highlight-keyword-btn').onclick = async () => {
    const i = document.getElementById('highlight-keyword-input');
    const val = i.value.trim().toLowerCase();
    if (val && !highlightKeywords.includes(val)) { 
      highlightKeywords.push(val); 
      i.value = ''; 
      await saveAll(); 
      render(highlightKeywords, 'highlight-keyword-list'); 
    }
  };

  // --- Event Listeners: General Switches ---

  // Trigger save on any checkbox change
  document.querySelectorAll('.switch input').forEach(s => {
    s.onchange = async () => { await saveAll(); };
  });

  // --- Backup & Restore Logic ---

  // Export all settings to a JSON file
  document.getElementById('export-btn').onclick = async () => {
    const d = await chrome.storage.local.get(null);
    const blob = new Blob([JSON.stringify(d, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); 
    a.href = url; 
    a.download = `search-optimizer-export.json`; 
    a.click();
    URL.revokeObjectURL(url);
  };
  
  // Import settings from a JSON file
  document.getElementById('import-btn').onclick = () => {
    const i = document.createElement('input'); 
    i.type = 'file'; 
    i.accept = '.json';
    i.onchange = e => {
      const file = e.target.files[0];
      if (!file) return;
      const r = new FileReader(); 
      r.onload = async re => { 
        try {
          const config = JSON.parse(re.target.result);
          // Validate BEFORE touching storage: clear() followed by a failing set() would wipe the user's settings.
          if (!config || typeof config !== 'object' || Array.isArray(config)) {
            throw new Error('Not a settings object');
          }
          // Clear current storage and replace with imported config
          await chrome.storage.local.clear();
          await chrome.storage.local.set(config); 
          // Reload popup to apply changes
          window.location.reload(); 
        } catch (err) {
          alert('This file is not a valid Search Optimizer export. Your settings were not changed.');
        }
      };
      r.readAsText(file);
    };
    i.click();
  };

  // Sync state with storage when changes occur externally (e.g. direct webpage clicks)
  chrome.storage.onChanged.addListener(async (changes, areaName) => {
    if (areaName === 'local') {
      if (changes.extensionEnabled) renderEnabled(changes.extensionEnabled.newValue !== false);
      const latestStore = await chrome.storage.local.get(null);
      
      // Update lists and counts (we do not sync googleModules or hiddenTabs as they are only modified in popup)
      if (changes.searchFilters) {
        searchFilters = latestStore.searchFilters || [];
        render(searchFilters, 'site-list'); 
      }
      if (changes.blockedKeywords) {
        blockedKeywords = latestStore.blockedKeywords || [];
        render(blockedKeywords, 'keyword-list');
      }
      if (changes.highlightFilters) {
        highlightFilters = latestStore.highlightFilters || [];
        render(highlightFilters, 'highlight-site-list');
      }
      if (changes.highlightKeywords) {
        highlightKeywords = latestStore.highlightKeywords || [];
        render(highlightKeywords, 'highlight-keyword-list');
      }
      }
  });
});