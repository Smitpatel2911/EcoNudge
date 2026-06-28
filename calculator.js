/**
 * EcoNudge Computational Engine
 */

// Global Environmental Constants & Country configurations
const CO2_FACTOR_ELECTRICITY = 0.37; // kg CO2 per kWh
const CO2_FACTOR_WASTE_LANDFILL = 1.5; // kg CO2e per kg landfilled mixed waste

const COUNTRIES = {
  us: {
    name: "United States",
    currency: "USD",
    symbol: "$",
    distanceUnit: "miles",
    electricityRate: 0.16, // $/kWh
    wasteRate: 0.08,      // $/kg
    logisticsRate: 1.50,  // $/mile
    co2Logistics: 0.40,   // kg CO2/mile
    exchangeRate: 1.0,
  },
  uk: {
    name: "United Kingdom",
    currency: "GBP",
    symbol: "£",
    distanceUnit: "miles",
    electricityRate: 0.30, // £/kWh
    wasteRate: 0.12,      // £/kg
    logisticsRate: 1.20,  // £/mile
    co2Logistics: 0.40,   // kg CO2/mile
    exchangeRate: 0.80,
  },
  de: {
    name: "Germany",
    currency: "EUR",
    symbol: "€",
    distanceUnit: "km",
    electricityRate: 0.35, // €/kWh
    wasteRate: 0.15,      // €/kg
    logisticsRate: 1.10,  // €/km
    co2Logistics: 0.25,   // kg CO2/km
    exchangeRate: 0.92,
  },
  in: {
    name: "India",
    currency: "INR",
    symbol: "₹",
    distanceUnit: "km",
    electricityRate: 8.00, // ₹/kWh
    wasteRate: 4.00,      // ₹/kg
    logisticsRate: 40.00, // ₹/km
    co2Logistics: 0.25,   // kg CO2/km
    exchangeRate: 83.0,
  },
  ca: {
    name: "Canada",
    currency: "CAD",
    symbol: "$",
    distanceUnit: "km",
    electricityRate: 0.14, // C$/kWh
    wasteRate: 0.09,      // C$/kg
    logisticsRate: 1.30,  // C$/km
    co2Logistics: 0.25,   // kg CO2/km
    exchangeRate: 1.37,
  },
  au: {
    name: "Australia",
    currency: "AUD",
    symbol: "$",
    distanceUnit: "km",
    electricityRate: 0.30, // A$/kWh
    wasteRate: 0.10,      // A$/kg
    logisticsRate: 1.40,  // A$/km
    co2Logistics: 0.25,   // kg CO2/km
    exchangeRate: 1.52,
  }
};

/**
 * Estimates annual operational baselines from user inputs.
 * Ensures numbers are validated and defaults are applied for safety.
 * 
 * @param {Object} inputs 
 * @returns {Object} Baselines structure
 */
function estimateAnnualBaselines(inputs) {
  // Extract inputs and sanitize (ensure they are non-negative numbers)
  const sector = inputs.businessSector || 'office';
  const monthlyBill = Math.max(0, parseFloat(inputs.monthlyElectricityBill) || 0);
  const weeklyWaste = Math.max(0, parseFloat(inputs.weeklyWaste) || 0);
  const monthlyDistance = Math.max(0, parseFloat(inputs.monthlyLogisticsDistance) || 0);
  const countryKey = inputs.country || 'us';
  const country = COUNTRIES[countryKey] || COUNTRIES.us;

  // 1. Energy Baseline
  const annualElectricityCost = monthlyBill * 12;
  const annualElectricityKwh = annualElectricityCost / country.electricityRate;
  const annualElectricityCo2 = annualElectricityKwh * CO2_FACTOR_ELECTRICITY;

  // 2. Waste Baseline
  const annualWasteKg = weeklyWaste * 52;
  const annualWasteCost = annualWasteKg * country.wasteRate;
  
  // Custom waste carbon baseline based on composition
  // Food waste releases more methane in landfills (higher CO2e factor)
  let wasteCo2Factor = CO2_FACTOR_WASTE_LANDFILL;
  if (inputs.wasteType === 'food') wasteCo2Factor = 1.8;
  else if (inputs.wasteType === 'paper') wasteCo2Factor = 1.0;
  else if (inputs.wasteType === 'plastic') wasteCo2Factor = 1.2;
  
  const annualWasteCo2 = annualWasteKg * wasteCo2Factor;

  // 3. Logistics Baseline
  const annualLogisticsDistance = monthlyDistance * 12;
  const annualLogisticsCost = annualLogisticsDistance * country.logisticsRate;
  const annualLogisticsCo2 = annualLogisticsDistance * country.co2Logistics;

  // Totals
  const totalBaselineCost = annualElectricityCost + annualWasteCost + annualLogisticsCost;
  const totalBaselineCo2 = annualElectricityCo2 + annualWasteCo2 + annualLogisticsCo2;

  return {
    sector,
    countryKey,
    annualElectricityKwh,
    annualElectricityCost,
    annualElectricityCo2,
    annualWasteKg,
    annualWasteCost,
    annualWasteCo2,
    annualLogisticsDistance,
    annualLogisticsCost,
    annualLogisticsCo2,
    totalBaselineCost,
    totalBaselineCo2
  };
}

/**
 * Calculates projections for a single sustainability nudge.
 * 
 * @param {Object} nudge - Nudge document from database
 * @param {number} scaleFactor - Slider level (0.0 to 1.0)
 * @param {Object} baselines - Output from estimateAnnualBaselines
 * @returns {Object} Savings and costs metrics
 */
function calculateNudgeSavings(nudge, scaleFactor, baselines) {
  // Ensure scale factor is bounded
  const scale = Math.min(1, Math.max(0, parseFloat(scaleFactor) || 0));
  const countryKey = baselines.countryKey || 'us';
  const country = COUNTRIES[countryKey] || COUNTRIES.us;

  // US defaults (reference values in SUSTAINABILITY_DB)
  const US_ELECTRICITY_RATE = 0.15;
  const US_WASTE_RATE = 0.08;
  const US_LOGISTICS_RATE = 1.50;

  let localSavingsFactor = nudge.savings_factor;
  let localBaseCost = nudge.base_cost * country.exchangeRate;

  if (nudge.category === 'energy') {
    // Scale energy savings factor by local electricity rate ratio
    localSavingsFactor = nudge.savings_factor * (country.electricityRate / US_ELECTRICITY_RATE);
  } else if (nudge.category === 'waste') {
    if (nudge.id === 'waste_paperless_operations') {
      // Paperless savings are material cost savings, scaling with currency exchange rate
      localSavingsFactor = nudge.savings_factor * country.exchangeRate;
    } else {
      // Other waste savings are based on tipping fees
      localSavingsFactor = nudge.savings_factor * (country.wasteRate / US_WASTE_RATE);
    }
  } else if (nudge.category === 'supply_chain') {
    if (nudge.id === 'supply_chain_reusable_packaging') {
      // Reusable packaging saves cardboard material costs
      localSavingsFactor = nudge.savings_factor * country.exchangeRate;
    } else {
      // Logistics consolidations/local sourcing scale based on local logistics rate
      localSavingsFactor = nudge.savings_factor * (country.logisticsRate / US_LOGISTICS_RATE);
    }
  }

  let costSavings = 0;
  let co2Savings = 0;
  let unitImpact = 0; // Quantifiable metric units saved (kWh, kg, miles/km)

  if (nudge.category === 'energy') {
    const kwhPool = baselines.annualElectricityKwh;
    const share = nudge.calculator_params.annual_use_percentage;
    const efficiency = nudge.calculator_params.reduction_efficiency;
    
    unitImpact = kwhPool * share * efficiency * scale;
    costSavings = unitImpact * localSavingsFactor;
    co2Savings = unitImpact * nudge.co2_factor;

  } else if (nudge.category === 'waste') {
    const wastePool = baselines.annualWasteKg;
    const efficiency = nudge.calculator_params.reduction_efficiency;
    
    // Adjust waste stream calculations based on business sector relevance
    let relevanceFactor = 1.0;
    if (nudge.id === 'waste_compost_organics') {
      if (baselines.sector === 'restaurant') relevanceFactor = 1.2;
      else if (baselines.sector === 'office' || baselines.sector === 'retail') relevanceFactor = 0.3;
    } else if (nudge.id === 'waste_paperless_operations') {
      if (baselines.sector === 'office') relevanceFactor = 1.3;
      if (baselines.sector === 'restaurant') relevanceFactor = 0.5;
    }

    unitImpact = wastePool * efficiency * relevanceFactor * scale;
    costSavings = unitImpact * localSavingsFactor;
    co2Savings = unitImpact * nudge.co2_factor;

  } else if (nudge.category === 'supply_chain') {
    const distancePool = baselines.annualLogisticsDistance;
    const efficiency = nudge.calculator_params.reduction_efficiency;
    
    if (nudge.id === 'supply_chain_reusable_packaging') {
      // Adjust shipment estimation divisor: 50 miles is ~80 km
      const divisor = country.distanceUnit === 'km' ? 80 : 50;
      const estimatedShipments = Math.max(12, distancePool / divisor);
      unitImpact = estimatedShipments * efficiency * scale;
      costSavings = unitImpact * localSavingsFactor;
      co2Savings = unitImpact * nudge.co2_factor;
    } else {
      unitImpact = distancePool * efficiency * scale;
      costSavings = unitImpact * localSavingsFactor;
      co2Savings = unitImpact * nudge.co2_factor;
      
      // If country uses km, scale logistics CO2 factor (0.40 kg/mile -> 0.25 kg/km)
      if (country.distanceUnit === 'km') {
        co2Savings = unitImpact * (nudge.co2_factor * (country.co2Logistics / 0.40));
      }
    }
  }

  // Round values
  costSavings = Math.round(costSavings * 100) / 100;
  co2Savings = Math.round(co2Savings * 100) / 100;
  unitImpact = Math.round(unitImpact * 100) / 100;

  // Implementation Setup Cost (flat cost multiplied by implementation scale)
  const implementationCost = Math.round(localBaseCost * scale);
  
  // Calculate payback period in months
  let paybackMonths = 0;
  if (costSavings > 0) {
    paybackMonths = Math.round((implementationCost / (costSavings / 12)) * 10) / 10;
  }

  return {
    nudgeId: nudge.id,
    title: nudge.title,
    category: nudge.category,
    costSavings,
    co2Savings,
    implementationCost,
    paybackMonths,
    unitImpact,
    unitName: nudge.unit_name
  };
}

/**
 * Runs aggregated calculator across a set of active nudges.
 * 
 * @param {Array<Object>} activeNudges - List of { nudge, scaleFactor }
 * @param {Object} baselines - Baseline values from estimateAnnualBaselines
 * @returns {Object} Comprehensive projections
 */
function calculateTotalProjections(activeNudges, baselines) {
  let totalCostSavings = 0;
  let totalCo2Savings = 0;
  let totalImplementationCost = 0;

  const savingsBreakdown = { energy: 0, waste: 0, supply_chain: 0 };
  const co2Breakdown = { energy: 0, waste: 0, supply_chain: 0 };
  
  const nudgeResults = activeNudges.map(item => {
    const result = calculateNudgeSavings(item.nudge, item.scaleFactor, baselines);
    
    totalCostSavings += result.costSavings;
    totalCo2Savings += result.co2Savings;
    totalImplementationCost += result.implementationCost;

    savingsBreakdown[result.category] += result.costSavings;
    co2Breakdown[result.category] += result.co2Savings;

    return result;
  });

  // Payback period for entire plan
  let overallPaybackMonths = 0;
  if (totalCostSavings > 0) {
    overallPaybackMonths = Math.round((totalImplementationCost / (totalCostSavings / 12)) * 10) / 10;
  }

  // Calculate new annual rates
  const newAnnualCost = Math.max(0, Math.round((baselines.totalBaselineCost - totalCostSavings) * 100) / 100);
  const newAnnualCo2 = Math.max(0, Math.round((baselines.totalBaselineCo2 - totalCo2Savings) * 100) / 100);

  // Clean rounding
  totalCostSavings = Math.round(totalCostSavings * 100) / 100;
  totalCo2Savings = Math.round(totalCo2Savings * 100) / 100;
  
  for (let cat in savingsBreakdown) {
    savingsBreakdown[cat] = Math.round(savingsBreakdown[cat] * 100) / 100;
    co2Breakdown[cat] = Math.round(co2Breakdown[cat] * 100) / 100;
  }

  return {
    nudgeResults,
    totalCostSavings,
    totalCo2Savings,
    totalImplementationCost,
    overallPaybackMonths,
    newAnnualCost,
    newAnnualCo2,
    savingsBreakdown,
    co2Breakdown
  };
}

// Export for node or browser
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    estimateAnnualBaselines,
    calculateNudgeSavings,
    calculateTotalProjections,
    COUNTRIES
  };
} else {
  window.estimateAnnualBaselines = estimateAnnualBaselines;
  window.calculateNudgeSavings = calculateNudgeSavings;
  window.calculateTotalProjections = calculateTotalProjections;
  window.COUNTRIES = COUNTRIES;
}
