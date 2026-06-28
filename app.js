/**
 * EcoNudge Application Orchestrator
 */

// Application State
let appState = {
  theme: 'dark',
  apiKey: '',
  selectedModel: 'gemini-2.5-flash',
  activeTab: 'advisor',
  inputs: null,
  baselines: null,
  activeNudges: [], // Array of { nudge, scaleFactor, justification }
  dbCategoryFilter: 'all'
};

// Global Chart References
let roiChartInstance = null;
let breakdownChartInstance = null;

// Initialize on page load
window.addEventListener('DOMContentLoaded', () => {
  loadSettings();
  initTheme();
  switchTab('advisor');
  
  // Set up settings field values
  document.getElementById('gemini-api-key').value = appState.apiKey || '';
  document.getElementById('gemini-model-select').value = appState.selectedModel || 'gemini-2.5-flash';
  updateAiStatusBadge();

  // Initialize form labels and DB explorer for active country selection
  const selectedCountry = document.getElementById('business-country').value || 'us';
  updateFormLabelsForCountry(selectedCountry);
});

// Helper: Sleep function for terminal animations
const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

function formatUnitName(unitName, distanceUnit) {
  if (distanceUnit === 'km') {
    return unitName.replace('miles', 'km').replace('mile', 'km');
  }
  return unitName;
}

function updateFormLabelsForCountry(countryKey) {
  const country = window.COUNTRIES[countryKey] || window.COUNTRIES.us;
  
  // Update currency labels in the form
  const currencyElements = document.querySelectorAll('.currency-symbol');
  currencyElements.forEach(el => {
    el.textContent = country.symbol;
  });
  
  // Update distance labels in the form
  const distanceElements = document.querySelectorAll('.distance-unit');
  distanceElements.forEach(el => {
    el.textContent = country.distanceUnit;
  });
  
  // Refresh database explorer to show local values
  renderDatabaseExplorer();
}

/* ==========================================================================
   THEME & STORAGE OPERATIONS
   ========================================================================== */

function initTheme() {
  const savedTheme = localStorage.getItem('econudge-theme') || 'dark';
  appState.theme = savedTheme;
  document.documentElement.setAttribute('data-theme', savedTheme);
  updateThemeIcon();
}

function toggleTheme() {
  appState.theme = appState.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', appState.theme);
  localStorage.setItem('econudge-theme', appState.theme);
  updateThemeIcon();
}

function updateThemeIcon() {
  const icon = document.getElementById('theme-icon');
  if (appState.theme === 'light') {
    icon.setAttribute('data-lucide', 'moon');
  } else {
    icon.setAttribute('data-lucide', 'sun');
  }
  lucide.createIcons();
}

function loadSettings() {
  appState.apiKey = localStorage.getItem('econudge-gemini-key') || '';
  appState.selectedModel = localStorage.getItem('econudge-gemini-model') || 'gemini-2.5-flash';
}

function updateAiStatusBadge() {
  const badge = document.getElementById('ai-status-badge');
  if (appState.apiKey) {
    badge.style.background = 'rgba(16, 185, 129, 0.1)';
    badge.style.color = '#34d399';
    badge.style.borderColor = 'rgba(16, 185, 129, 0.2)';
    badge.innerHTML = `
      <i data-lucide="check-circle" style="width: 12px; height: 12px; display: inline-block; vertical-align: middle; margin-right: 4px;"></i>
      Gemini AI Active (${appState.selectedModel})
    `;
  } else {
    badge.style.background = 'rgba(245, 158, 11, 0.1)';
    badge.style.color = '#fbbf24';
    badge.style.borderColor = 'rgba(245, 158, 11, 0.2)';
    badge.innerHTML = `
      <i data-lucide="shield-alert" style="width: 12px; height: 12px; display: inline-block; vertical-align: middle; margin-right: 4px;"></i>
      Demo Mode (Local Heuristics)
    `;
  }
  lucide.createIcons();
}

function openSettingsModal() {
  document.getElementById('settings-modal').classList.add('active');
}

function closeSettingsModal() {
  document.getElementById('settings-modal').classList.remove('active');
}

function saveSettings() {
  const keyInput = document.getElementById('gemini-api-key').value.trim();
  const modelSelect = document.getElementById('gemini-model-select').value;

  appState.apiKey = keyInput;
  appState.selectedModel = modelSelect;

  localStorage.setItem('econudge-gemini-key', keyInput);
  localStorage.setItem('econudge-gemini-model', modelSelect);

  closeSettingsModal();
  updateAiStatusBadge();
  writeLog(`System settings updated. Engine: ${keyInput ? 'Google Gemini API' : 'Demo Heuristics'}`, 'info');
}

/* ==========================================================================
   NAVIGATION
   ========================================================================== */

function switchTab(tabId) {
  appState.activeTab = tabId;
  
  // Update Tab views
  document.querySelectorAll('.tab-content').forEach(el => {
    el.classList.remove('active');
  });
  document.getElementById(`tab-${tabId}`).classList.add('active');

  // Update Tab buttons styling
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.classList.remove('active');
  });
  
  if (tabId === 'advisor') {
    document.getElementById('tab-advisor-btn').classList.add('active');
  } else if (tabId === 'explorer') {
    document.getElementById('tab-explorer-btn').classList.add('active');
  } else if (tabId === 'report') {
    document.getElementById('tab-report-btn').classList.add('active');
  }

  // If entering the report tab, rebuild/sync data based on current state
  if (tabId === 'report' && appState.inputs && appState.baselines) {
    runCalculationsAndUpdateUI();
  }
}

/* ==========================================================================
   AGENT LOGGING TERMINAL
   ========================================================================== */

function clearTerminal() {
  const terminal = document.getElementById('terminal-body');
  terminal.innerHTML = '<span class="terminal-cursor"></span>';
}

async function writeLog(message, type = 'system') {
  const terminal = document.getElementById('terminal-body');
  const cursor = terminal.querySelector('.terminal-cursor');
  
  const logLine = document.createElement('div');
  logLine.className = `terminal-line ${type}`;
  logLine.textContent = `[${new Date().toLocaleTimeString()}] ${message}`;
  
  terminal.insertBefore(logLine, cursor);
  terminal.scrollTop = terminal.scrollHeight;
  await sleep(100); // Small standard execution delay for rendering feedback
}

/* ==========================================================================
   RAG AGENT REASONING CORE
   ========================================================================== */

async function runAdvisorAgent(event) {
  event.preventDefault();

  // Read Inputs
  const sector = document.getElementById('business-sector').value;
  const country = document.getElementById('business-country').value;
  const bill = parseFloat(document.getElementById('monthly-energy-bill').value) || 0;
  const waste = parseFloat(document.getElementById('weekly-waste').value) || 0;
  const wasteType = document.getElementById('waste-type').value;
  const distance = parseFloat(document.getElementById('monthly-logistics-distance').value) || 0;

  appState.inputs = {
    businessSector: sector,
    country: country,
    monthlyElectricityBill: bill,
    weeklyWaste: waste,
    wasteType: wasteType,
    monthlyLogisticsDistance: distance
  };

  // Run Baselines
  appState.baselines = estimateAnnualBaselines(appState.inputs);

  const countryObj = window.COUNTRIES[country] || window.COUNTRIES.us;

  // Setup Terminal Logs
  clearTerminal();
  await writeLog("EcoNudge Diagnostics initialized.", "info");
  await sleep(200);
  await writeLog(`Input Sector parsed: ${sector.toUpperCase()} (${countryObj.name})`, "info");
  await writeLog(`Establishing operational baselines...`, "info");
  await writeLog(`Annual Baselines: Energy = ${Math.round(appState.baselines.annualElectricityKwh)} kWh, Waste = ${appState.baselines.annualWasteKg} kg, Logistics = ${appState.baselines.annualLogisticsDistance} ${countryObj.distanceUnit}.`, "info");
  await sleep(400);

  // Step 2: Semantic RAG Retrieval
  await writeLog("Executing RAG Search over internal Sustainability Practice DB...", "info");
  await sleep(300);

  // Formulate Query from operational parameters
  const ragQuery = `Sector: ${sector}. Country: ${countryObj.name}. High billing electricity energy options. Waste weight of ${waste}kg consisting of ${wasteType}. Shipping deliveries travel distance ${distance} ${countryObj.distanceUnit}.`;
  const retrievedDocs = retrieveSustainabilityDocs(ragQuery, null, 6);

  await writeLog(`RAG matched ${retrievedDocs.length} benchmark guidelines from database.`, "success");
  retrievedDocs.forEach(doc => {
    writeLog(`- Retrieved: "${doc.title}" (Score: ${doc.retrieval_score.toFixed(1)})`, "system");
  });
  await sleep(500);

  // Step 3: LLM Reasoning or Heuristics Fallback
  await writeLog("Connecting to LLM Reasoning engine...", "info");
  
  let recommendations = [];
  let isRealAI = false;

  if (appState.apiKey) {
    try {
      await writeLog(`Calling Google Gemini API using model: ${appState.selectedModel}...`, "info");
      
      recommendations = await queryGeminiAdvisor(appState.inputs, retrievedDocs);
      isRealAI = true;
      
      await writeLog("Gemini LLM reasoning successfully parsed recommendations via JSON Schema.", "success");
    } catch (err) {
      console.error(err);
      await writeLog(`Gemini API Error: ${err.message}. Falling back to Demo Mode heuristics.`, "warn");
      recommendations = getFallbackHeuristics(appState.inputs, retrievedDocs);
    }
  } else {
    await writeLog("No API Key detected. Engaging 'Demo Mode' rule-based heuristics...", "warn");
    await sleep(600);
    recommendations = getFallbackHeuristics(appState.inputs, retrievedDocs);
  }

  // Step 4: Map recommendations back to sustainability DB items
  appState.activeNudges = [];
  recommendations.forEach(rec => {
    const docMatch = SUSTAINABILITY_DB.find(d => d.id === rec.nudge_id);
    if (docMatch) {
      appState.activeNudges.push({
        nudge: docMatch,
        scaleFactor: rec.suggested_scale,
        justification: rec.justification
      });
    }
  });

  await writeLog(`Diagnostics complete. Active Nudges loaded: ${appState.activeNudges.length}. Render UI...`, "success");
  
  // Transition UI
  document.getElementById('dashboard-empty-state').style.display = 'none';
  document.getElementById('dashboard-results-container').style.display = 'grid';
  
  // Draw Nudges inside Advisor Tab
  renderAdvisorNudges();
  
  // Compute Projections & Render Graphs
  runCalculationsAndUpdateUI(isRealAI);
}

/**
 * Contacts the Gemini API with structured outputs schema.
 */
async function queryGeminiAdvisor(inputs, docs) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${appState.selectedModel}:generateContent?key=${appState.apiKey}`;

  const countryObj = window.COUNTRIES[inputs.country] || window.COUNTRIES.us;

  // Build Context for prompt
  const docTextSnippet = docs.map((d, index) => {
    return `[Doc ID: ${d.id}] Category: ${d.category}\nTitle: ${d.title}\nCitations: ${d.citations.join(', ')}\nBenchmark: ${d.benchmark_text}\nBase Setup Cost: $${d.base_cost} (USD)`;
  }).join('\n\n');

  const prompt = `
You are the EcoNudge AI Sustainability Advisor for Small Businesses.
Analyze the following operational profile for a small business:
- Sector: ${inputs.businessSector}
- Location/Country: ${countryObj.name}
- Local Currency: ${countryObj.currency} (${countryObj.symbol})
- Monthly Electricity Bill: ${countryObj.symbol}${inputs.monthlyElectricityBill} (${countryObj.currency})
- Weekly Waste Weight: ${inputs.weeklyWaste} kg (Dominant type: ${inputs.wasteType})
- Monthly Logistics Freight/Delivery Distance: ${inputs.monthlyLogisticsDistance} ${countryObj.distanceUnit}

RETRIEVED SUSTAINABILITY PRACTICE DOCUMENTS (RAG Corpus, note that costs/rates in the database are specified in USD base units, but you should reason in local currency ${countryObj.currency}):
${docTextSnippet}

YOUR TASK:
Determine which of the retrieved guidelines (Doc IDs) are most relevant to this business.
Choose the top 3-4 guidelines.
For each recommended guideline:
1. Provide a tailored, concise justification (2 sentences max) explaining WHY it applies to their operations and citation facts. Reference their sector, inputs, and country context where appropriate. When referencing monetary amounts, write them in the local currency (${countryObj.symbol} / ${countryObj.currency}) rather than USD.
2. Propose a suggested starting intensity scale factor (between 0.1 and 1.0) indicating how aggressively they should adopt it initially.

You MUST respond strictly in the JSON format matching the schema requested. Do not include markdown code block formatting in the raw network payload, return raw JSON string.
`;

  const requestBody = {
    contents: [
      {
        role: "user",
        parts: [{ text: prompt }]
      }
    ],
    generationConfig: {
      responseMimeType: "application/json",
      responseSchema: {
        type: "OBJECT",
        properties: {
          nudges: {
            type: "ARRAY",
            description: "Recommended sustainability nudges.",
            items: {
              type: "OBJECT",
              properties: {
                nudge_id: {
                  type: "STRING",
                  description: "Must match one of the retrieved Doc IDs exactly."
                },
                justification: {
                  type: "STRING",
                  description: "Contextual reasoning citing inputs and sector details."
                },
                suggested_scale: {
                  type: "NUMBER",
                  description: "Initial recommended scale factor from 0.1 to 1.0."
                }
              },
              required: ["nudge_id", "justification", "suggested_scale"]
            }
          }
        },
        required: ["nudges"]
      }
    }
  };

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(requestBody)
  });

  if (!response.ok) {
    const errorBody = await response.json();
    throw new Error(errorBody.error?.message || "HTTP Connection Failed");
  }

  const result = await response.json();
  const textResponse = result.candidates[0].content.parts[0].text;
  
  const parsedData = JSON.parse(textResponse);
  return parsedData.nudges || [];
}

/**
 * Local Heuristics Fallback Engine (Demo Mode)
 */
function getFallbackHeuristics(inputs, docs) {
  const recommendations = [];
  const countryObj = window.COUNTRIES[inputs.country] || window.COUNTRIES.us;
  
  docs.forEach(doc => {
    let matches = false;
    let justification = "";
    let suggested_scale = 0.5;

    if (doc.category === 'energy' && inputs.monthlyElectricityBill > 0) {
      matches = true;
      if (doc.id === 'energy_led_lighting') {
        justification = `Switching your lighting load to LEDs is highly applicable for a ${inputs.businessSector} setup. Based on your ${countryObj.symbol}${inputs.monthlyElectricityBill}/mo bill, lighting represents up to 20% of your energy overhead.`;
        suggested_scale = 1.0;
      } else if (doc.id === 'energy_smart_thermostat') {
        justification = `Smart thermostats regulate off-peak HVAC use. A standard ${inputs.businessSector} can drop climate control demands by 10% during closed hours.`;
        suggested_scale = 0.8;
      } else {
        justification = `Routine tune-ups on HVAC units prevent efficiency degradation, directly lowering cooling costs for your sector.`;
        suggested_scale = 0.5;
      }
    }

    if (doc.category === 'waste' && inputs.weeklyWaste > 0) {
      if (doc.id === 'waste_compost_organics' && (inputs.wasteType === 'food' || inputs.businessSector === 'restaurant')) {
        matches = true;
        justification = `For restaurants or food-heavy waste streams, composting diverts organic waste which avoids commercial tipping rates while blocking landfill emissions.`;
        suggested_scale = 0.8;
      } else if (doc.id === 'waste_paperless_operations' && inputs.businessSector === 'office') {
        matches = true;
        justification = `Office environments run heavy on document invoicing. Sourcing a cloud-receipt system cuts inventory waste significantly.`;
        suggested_scale = 0.9;
      } else if (doc.id === 'waste_recycle_program') {
        matches = true;
        justification = `Diverting paper, glass, and metals to recycling can lower standard landfill hauler volumes by 40% for typical small business setups.`;
        suggested_scale = 1.0;
      }
    }

    if (doc.category === 'supply_chain' && inputs.monthlyLogisticsDistance > 0) {
      if (doc.id === 'supply_chain_local_sourcing' && inputs.monthlyLogisticsDistance > 100) {
        matches = true;
        justification = `By transitioning vendor deliveries locally, you significantly cut down freight fuel surcharges on your ${inputs.monthlyLogisticsDistance} ${countryObj.distanceUnit} of logistics.`;
        suggested_scale = 0.4;
      } else if (doc.id === 'supply_chain_bulk_ordering') {
        matches = true;
        justification = `Consolidating multiple deliveries reduces overall supply carrier overhead and packaging waste.`;
        suggested_scale = 0.6;
      } else if (doc.id === 'supply_chain_reusable_packaging') {
        matches = true;
        justification = `Adopting reusable delivery totes blocks continuous single-use container consumption.`;
        suggested_scale = 0.5;
      }
    }

    if (matches) {
      recommendations.push({
        nudge_id: doc.id,
        justification: justification,
        suggested_scale: suggested_scale
      });
    }
  });

  // Limit to top 4 recommendations
  return recommendations.slice(0, 4);
}

/* ==========================================================================
   RENDER & VISUALIZATION INTERFACE
   ========================================================================== */

/**
 * Renders the Nudges list containing range inputs inside Tab 1.
 */
function renderAdvisorNudges() {
  const container = document.getElementById('nudges-container');
  container.innerHTML = '';
  
  document.getElementById('nudges-count-badge').textContent = `${appState.activeNudges.length} Actions Identified`;

  const countryObj = window.COUNTRIES[appState.inputs?.country || 'us'] || window.COUNTRIES.us;

  appState.activeNudges.forEach((item, index) => {
    const card = document.createElement('div');
    card.className = 'glass-panel nudge-card';
    card.setAttribute('data-nudge-id', item.nudge.id);
    card.style.setProperty('--border-cat', getCategoryColor(item.nudge.category));
    
    // Convert to percentage
    const initialPercent = Math.round(item.scaleFactor * 100);

    card.innerHTML = `
      <div class="nudge-header">
        <div class="nudge-title-area">
          <span class="badge ${item.nudge.category}">${item.nudge.category.replace('_', ' ')}</span>
          <h4 style="margin-top: 0.4rem;">${item.nudge.title}</h4>
        </div>
      </div>
      
      <div class="nudge-justification">
        ${item.justification}
      </div>

      <div class="nudge-benchmark">
        <strong>Benchmark Basis:</strong> ${item.nudge.benchmark_text}
      </div>

      <div class="nudge-sliders">
        <div class="slider-group">
          <label for="slider-${item.nudge.id}">Implementation Level</label>
          <div class="slider-container">
            <input type="range" id="slider-${item.nudge.id}" min="0" max="100" value="${initialPercent}" oninput="updateNudgeScale('${item.nudge.id}', this.value)">
            <span class="slider-value" id="val-${item.nudge.id}">${initialPercent}%</span>
          </div>
        </div>
      </div>

      <div class="nudge-footer">
        <div class="nudge-metrics">
          <div class="nudge-metric">Savings: <span id="nudge-sav-${item.nudge.id}">${countryObj.symbol}0.00/yr</span></div>
          <div class="nudge-metric">CO₂ Offsets: <span id="nudge-co2-${item.nudge.id}">0 kg</span></div>
          <div class="nudge-metric">Setup: <span id="nudge-cost-${item.nudge.id}">${countryObj.symbol}0</span></div>
        </div>
        <div class="nudge-citations">
          ${item.nudge.citations.map(c => `<span class="citation-tag">${c}</span>`).join('')}
        </div>
      </div>
    `;

    container.appendChild(card);
  });
}

/**
 * Triggered by recommendation sliders. Recalculates metrics.
 */
function updateNudgeScale(nudgeId, value) {
  // Update state
  const match = appState.activeNudges.find(item => item.nudge.id === nudgeId);
  if (match) {
    match.scaleFactor = parseFloat(value) / 100;
  }
  
  // Update visual text for range input
  document.getElementById(`val-${nudgeId}`).textContent = `${value}%`;

  // Run projections and redraw metrics
  runCalculationsAndUpdateUI();
}

/**
 * Runs calculator updates, refreshes charts, KPIs, and Report Preview sheets.
 */
function runCalculationsAndUpdateUI(isRealAI = null) {
  if (!appState.inputs || !appState.baselines) return;

  const countryObj = window.COUNTRIES[appState.inputs.country || 'us'] || window.COUNTRIES.us;

  // Run overall projections
  const projections = calculateTotalProjections(appState.activeNudges, appState.baselines);

  // 1. Update individual nudge metrics inside the HTML list
  projections.nudgeResults.forEach(res => {
    const savingsEl = document.getElementById(`nudge-sav-${res.nudgeId}`);
    const co2El = document.getElementById(`nudge-co2-${res.nudgeId}`);
    const costEl = document.getElementById(`nudge-cost-${res.nudgeId}`);
    
    if (savingsEl && co2El && costEl) {
      savingsEl.textContent = `${countryObj.symbol}${res.costSavings.toLocaleString(undefined, { maximumFractionDigits: 0 })}/yr`;
      co2El.textContent = `${Math.round(res.co2Savings)} kg`;
      costEl.textContent = `${countryObj.symbol}${Math.round(res.implementationCost)}`;
    }
  });

  // 2. Update central KPI display cards
  document.getElementById('kpi-annual-savings').textContent = 
    `${countryObj.symbol}${projections.totalCostSavings.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  
  const savingsPct = appState.baselines.totalBaselineCost > 0
    ? Math.round((projections.totalCostSavings / appState.baselines.totalBaselineCost) * 100)
    : 0;
  document.getElementById('kpi-savings-pct').textContent = `${savingsPct}% reduction on baselines`;

  document.getElementById('kpi-carbon-reduction').textContent = `${Math.round(projections.totalCo2Savings).toLocaleString()} kg`;
  
  // Tree offsets comparison: standard EPA calculation is ~22kg of CO2 absorbed per tree yearly
  const treeCount = Math.round(projections.totalCo2Savings / 22);
  document.getElementById('kpi-carbon-trees').textContent = `Equivalent to ~${treeCount} trees/yr`;

  document.getElementById('kpi-setup-cost').textContent = `${countryObj.symbol}${Math.round(projections.totalImplementationCost).toLocaleString()}`;
  document.getElementById('kpi-payback-period').textContent = `Payback period: ${projections.overallPaybackMonths} months`;

  // 3. Draw Charts
  drawCharts(projections);

  // 4. Update the printable Report sheet
  const engineMode = isRealAI !== null ? isRealAI : (appState.apiKey ? true : false);
  updateReportSheet(appState.inputs, appState.baselines, projections, engineMode);
}

/**
 * Instantiates Chart.js line and doughnut graphs.
 */
function drawCharts(projections) {
  // Destory previous chart instances to avoid errors
  if (roiChartInstance) roiChartInstance.destroy();
  if (breakdownChartInstance) breakdownChartInstance.destroy();

  const countryObj = window.COUNTRIES[appState.inputs?.country || 'us'] || window.COUNTRIES.us;

  // ROI Canvas
  const roiCtx = document.getElementById('roiChart').getContext('2d');
  
  // Calculate cumulative net savings over 5 years
  const cumulativeSavings = [];
  const labels = ['Setup', 'Year 1', 'Year 2', 'Year 3', 'Year 4', 'Year 5'];
  
  // Setup (Year 0) represents negative setup cost
  cumulativeSavings.push(-projections.totalImplementationCost);
  
  for (let yr = 1; yr <= 5; yr++) {
    cumulativeSavings.push((projections.totalCostSavings * yr) - projections.totalImplementationCost);
  }

  roiChartInstance = new Chart(roiCtx, {
    type: 'line',
    data: {
      labels: labels,
      datasets: [{
        label: `Net Balance (${countryObj.symbol})`,
        data: cumulativeSavings,
        borderColor: '#10b981',
        backgroundColor: 'rgba(16, 185, 129, 0.1)',
        borderWidth: 3,
        fill: true,
        tension: 0.3,
        pointBackgroundColor: '#10b981',
        pointRadius: 4
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        y: {
          grid: { color: 'rgba(255,255,255,0.05)' },
          ticks: { color: '#9ca3af', callback: (value) => `${countryObj.symbol}${value}` }
        },
        x: {
          grid: { display: false },
          ticks: { color: '#9ca3af' }
        }
      },
      plugins: {
        legend: { display: false }
      }
    }
  });

  // Breakdown Canvas
  const breakdownCtx = document.getElementById('breakdownChart').getContext('2d');
  
  const categories = ['Energy', 'Waste', 'Supply Chain'];
  const datasetValues = [
    projections.savingsBreakdown.energy,
    projections.savingsBreakdown.waste,
    projections.savingsBreakdown.supply_chain
  ];

  breakdownChartInstance = new Chart(breakdownCtx, {
    type: 'doughnut',
    data: {
      labels: categories,
      datasets: [{
        data: datasetValues,
        backgroundColor: ['#fbbf24', '#10b981', '#06b6d4'],
        borderWidth: 0
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'right',
          labels: { color: '#9ca3af', boxWidth: 12, font: { family: 'Outfit' } }
        }
      },
      cutout: '65%'
    }
  });
}

/* ==========================================================================
   DATABASE EXPLORER TAB
   ========================================================================== */

/**
 * Dynamic populator for sustainability practices cards (Tab 2).
 */
function renderDatabaseExplorer() {
  const grid = document.getElementById('db-explorer-grid');
  grid.innerHTML = '';

  const query = document.getElementById('db-search').value.trim();
  const filterCat = appState.dbCategoryFilter === 'all' ? null : appState.dbCategoryFilter;

  // Retrieve documents (returns everything if query is blank)
  const docs = retrieveSustainabilityDocs(query, filterCat, 50);

  if (docs.length === 0) {
    grid.innerHTML = `
      <div style="grid-column: 1/-1; text-align:center; padding: 3rem; color: var(--text-muted);">
        <i data-lucide="database-backup" style="width: 48px; height: 48px; margin-bottom: 1rem;"></i>
        <p>No guidelines found matching your filter criteria.</p>
      </div>
    `;
    lucide.createIcons();
    return;
  }

  const selectedCountryKey = document.getElementById('business-country')?.value || 'us';
  const country = window.COUNTRIES[selectedCountryKey] || window.COUNTRIES.us;

  docs.forEach(doc => {
    // Localize the values
    const localBaseCost = Math.round(doc.base_cost * country.exchangeRate);
    
    let localSavingsFactor = doc.savings_factor;
    if (doc.category === 'energy') {
      localSavingsFactor = doc.savings_factor * (country.electricityRate / 0.15);
    } else if (doc.category === 'waste') {
      if (doc.id === 'waste_paperless_operations') {
        localSavingsFactor = doc.savings_factor * country.exchangeRate;
      } else {
        localSavingsFactor = doc.savings_factor * (country.wasteRate / 0.08);
      }
    } else if (doc.category === 'supply_chain') {
      if (doc.id === 'supply_chain_reusable_packaging') {
        localSavingsFactor = doc.savings_factor * country.exchangeRate;
      } else {
        localSavingsFactor = doc.savings_factor * (country.logisticsRate / 1.50);
      }
    }
    localSavingsFactor = Math.round(localSavingsFactor * 100) / 100;
    const localUnitName = formatUnitName(doc.unit_name, country.distanceUnit);

    const card = document.createElement('div');
    card.className = 'glass-panel db-card';
    card.style.borderTop = `4px solid ${getCategoryColor(doc.category)}`;

    card.innerHTML = `
      <div class="db-card-body">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom: 0.5rem;">
          <span class="badge ${doc.category}">${doc.category.replace('_', ' ')}</span>
          <span style="font-size: 0.75rem; font-family: var(--font-mono); color: var(--text-muted);">ID: ${doc.id}</span>
        </div>
        <h3>${doc.title}</h3>
        <p>${doc.description}</p>
        
        <div style="font-size: 0.8rem; line-height: 1.4; color: var(--text-muted); margin-bottom: 1rem;">
          <strong>Benchmark:</strong> ${doc.benchmark_text}
        </div>
      </div>
      
      <div class="db-card-details">
        <div style="display:flex; justify-content:space-between; font-size: 0.8rem; color: var(--text-muted);">
          <span>Base Cost: <strong>${country.symbol}${localBaseCost}</strong></span>
          <span>Saves per unit: <strong>${country.symbol}${localSavingsFactor}/${localUnitName}</strong></span>
        </div>
        <div class="db-card-citations">
          <strong>Sources:</strong> ${doc.citations.map(c => `<span class="citation-tag" style="margin-right: 0.25rem;">${c}</span>`).join('')}
        </div>
      </div>
    `;

    grid.appendChild(card);
  });

  lucide.createIcons();
}

function filterDatabaseExplorer() {
  renderDatabaseExplorer();
}

function setDbCategoryFilter(category) {
  appState.dbCategoryFilter = category;
  
  // Set tab buttons styling
  const buttons = document.querySelectorAll('#db-category-filters .tab-btn');
  buttons.forEach(btn => {
    btn.classList.remove('active');
  });

  event.currentTarget.classList.add('active');
  renderDatabaseExplorer();
}
