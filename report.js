/**
 * EcoNudge Report Generation & Export Module
 */

/**
 * Renders the business diagnostics data into the report sheet view (Tab 3).
 * Called automatically whenever calculations or results change.
 * 
 * @param {Object} inputs - User raw input values
 * @param {Object} baselines - Computed annual operational baselines
 * @param {Object} projections - Consolidated projections across active nudges
 * @param {boolean} isRealAI - True if generated via LLM API, false if via Demo Mode
 */
function updateReportSheet(inputs, baselines, projections, isRealAI) {
  const countryObj = window.COUNTRIES[inputs.country || 'us'] || window.COUNTRIES.us;

  // Update Meta Area
  document.getElementById('rep-business-sector').textContent = 
    inputs.businessSector.charAt(0).toUpperCase() + inputs.businessSector.slice(1);
  document.getElementById('rep-business-country').textContent = countryObj.name;
  
  const currentDate = new Date().toLocaleDateString(undefined, { 
    year: 'numeric', month: 'long', day: 'numeric' 
  });
  document.getElementById('rep-date').textContent = currentDate;
  
  document.getElementById('rep-engine-mode').innerHTML = isRealAI 
    ? `<span style="color: #059669; font-weight: 600;">Active Gemini AI</span>` 
    : `<span style="color: #d97706; font-weight: 600;">Demo Mode (Heuristics)</span>`;

  // Update executive summary text based on performance
  const savingsPct = baselines.totalBaselineCost > 0 
    ? Math.round((projections.totalCostSavings / baselines.totalBaselineCost) * 100) 
    : 0;

  const summaryParagraph = document.getElementById('rep-executive-summary');
  if (projections.totalCostSavings > 0) {
    summaryParagraph.textContent = `Based on your operations data, EcoNudge has analyzed your business baseline costs (${countryObj.symbol}${Math.round(baselines.totalBaselineCost).toLocaleString()}/year) and footprint. We've compiled actionable nudges to save you up to ${countryObj.symbol}${Math.round(projections.totalCostSavings).toLocaleString()} annually (a ${savingsPct}% reduction). This collective optimization plan requires an estimated setup cost of ${countryObj.symbol}${Math.round(projections.totalImplementationCost).toLocaleString()}, with a projected payback period of just ${projections.overallPaybackMonths} months.`;
  } else {
    summaryParagraph.textContent = `Provide your operational data in the Advisor Dashboard to compile a personalized executive summary. EcoNudge will cross-reference energy loads, waste streams, and delivery distances to propose cost savings and carbon offset indicators.`;
  }

  // Update KPI Metrics
  document.getElementById('rep-kpi-savings').textContent = `${countryObj.symbol}${projections.totalCostSavings.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  document.getElementById('rep-kpi-savings-pct').textContent = `${savingsPct}% baseline cost reduction`;
  
  document.getElementById('rep-kpi-co2').textContent = `${Math.round(projections.totalCo2Savings).toLocaleString()} kg CO₂e`;
  const treeEquivalent = Math.round(projections.totalCo2Savings / 22); // A mature tree absorbs ~22kg of CO2 per year
  document.getElementById('rep-kpi-trees').textContent = `Equivalent to ~${treeEquivalent} mature trees/yr`;
  
  document.getElementById('rep-kpi-cost').textContent = `${countryObj.symbol}${Math.round(projections.totalImplementationCost).toLocaleString()}`;
  document.getElementById('rep-kpi-payback').textContent = `${projections.overallPaybackMonths} months payback period`;

  // Render recommendation items
  const nudgesListContainer = document.getElementById('rep-nudges-list-container');
  nudgesListContainer.innerHTML = '';

  if (projections.nudgeResults.length === 0) {
    nudgesListContainer.innerHTML = `<p style="color: #6b7280; font-style: italic;">No recommendations generated yet. Run diagnostics in the Advisor Dashboard.</p>`;
  } else {
    projections.nudgeResults.forEach(item => {
      // Find the justification provided in UI for this nudge
      const nudgeCardElement = document.querySelector(`.nudge-card[data-nudge-id="${item.nudgeId}"]`);
      const aiJustification = nudgeCardElement 
         ? nudgeCardElement.querySelector('.nudge-justification').textContent 
         : "Operational efficiency improvements citing benchmark standards.";

      const itemDiv = document.createElement('div');
      itemDiv.className = 'report-nudge-item';
      itemDiv.style.borderLeftColor = getCategoryColor(item.category);
      itemDiv.innerHTML = `
        <div class="report-nudge-title">${item.title} (${item.category.replace('_', ' ').toUpperCase()})</div>
        <div class="report-nudge-explanation"><strong>Advisor Insight:</strong> ${aiJustification}</div>
        <div class="report-nudge-stats">
          Savings: <span>${countryObj.symbol}${item.costSavings.toLocaleString()}/yr</span> | 
          CO₂ Reduced: <span>${Math.round(item.co2Savings)} kg/yr</span> | 
          Setup Cost: <span>${countryObj.symbol}${item.implementationCost}</span> | 
          Payback: <span>${item.paybackMonths} months</span>
        </div>
      `;
      nudgesListContainer.appendChild(itemDiv);
    });
  }

  // Compile citations
  const citationsList = document.getElementById('rep-citations-list');
  citationsList.innerHTML = '';
  
  const uniqueCitations = new Set();
  projections.nudgeResults.forEach(res => {
    // Lookup full nudge in db
    const origNudge = window.SUSTAINABILITY_DB.find(d => d.id === res.nudgeId);
    if (origNudge && origNudge.citations) {
      origNudge.citations.forEach(c => uniqueCitations.add(c));
    }
  });

  if (uniqueCitations.size === 0) {
    citationsList.innerHTML = `<li style="list-style-type: none; margin-left: -1.5rem; color: #6b7280;">No references cited. Run advisor steps.</li>`;
  } else {
    uniqueCitations.forEach(citation => {
      const li = document.createElement('li');
      li.textContent = citation;
      citationsList.appendChild(li);
    });
  }
}

/**
 * Returns clean colors for category borders
 */
function getCategoryColor(category) {
  if (category === 'energy') return '#fbbf24'; // Orange/yellow
  if (category === 'waste') return '#059669'; // Emerald
  return '#0891b2'; // Cyan/blue
}

/**
 * Exports the HTML report sheet container to PDF using html2pdf.js.
 * Falls back to browser printing if html2pdf is missing.
 */
function generatePdfReport() {
  const element = document.getElementById('report-sheet-content');
  const downloadBtn = document.getElementById('download-report-btn');
  
  // Temporarily update download button visual status
  downloadBtn.innerHTML = '<i data-lucide="loader-2" class="animate-spin" style="animation: spin 1s linear infinite;"></i> Generating PDF...';
  lucide.createIcons();

  if (typeof html2pdf !== 'undefined') {
    const opt = {
      margin:       15,
      filename:     'EcoNudge_Sustainability_Report.pdf',
      image:        { type: 'jpeg', quality: 0.98 },
      html2canvas:  { scale: 2, useCORS: true, letterRendering: true },
      jsPDF:        { unit: 'mm', format: 'a4', orientation: 'portrait' }
    };

    html2pdf().set(opt).from(element).save()
      .then(() => {
        resetDownloadBtn();
      })
      .catch(err => {
        console.error('PDF Generation Error: ', err);
        alert('Could not export PDF automatically. Opening print window instead.');
        window.print();
        resetDownloadBtn();
      });
  } else {
    // Fallback to browser standard print system
    window.print();
    resetDownloadBtn();
  }

  function resetDownloadBtn() {
    downloadBtn.innerHTML = '<i data-lucide="download"></i> Download PDF Report';
    lucide.createIcons();
  }
}

// Export for module/common usage
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { updateReportSheet, generatePdfReport };
}
