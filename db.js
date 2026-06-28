/**
 * EcoNudge Sustainability Database (RAG Corpus) & Retriever
 */

const SUSTAINABILITY_DB = [
  // --- ENERGY CATEGORY ---
  {
    id: "energy_led_lighting",
    category: "energy",
    title: "Switch to LED Lighting",
    description: "Upgrade all traditional incandescent and fluorescent light fixtures to energy-efficient LED bulbs.",
    benchmark_text: "According to the US Department of Energy (DOE), energy-efficient LEDs use up to 75% less energy and last up to 25 times longer than incandescent bulbs, saving on both electricity and maintenance costs.",
    base_cost: 450, // Average cost for a small business LED retrofit
    co2_factor: 0.37, // kg CO2 saved per kWh saved
    savings_factor: 0.15, // $ saved per kWh saved
    unit_name: "kWh",
    calculator_params: {
      annual_use_percentage: 0.20, // Lighting typically represents ~20% of an office/retail electric bill
      reduction_efficiency: 0.75 // 75% savings on lighting load
    },
    citations: ["US Department of Energy (DOE) LED Guide", "EnergyStar Commercial Buildings 2024"]
  },
  {
    id: "energy_smart_thermostat",
    category: "energy",
    title: "Install Smart Programmable Thermostats",
    description: "Install smart thermostats (like Nest or Ecobee) to automatically optimize temperature during closed or off-peak hours.",
    benchmark_text: "The US EPA EnergyStar program estimates that commercial building owners can save up to 10% on heating and cooling bills by optimizing HVAC schedules and utilizing smart thermostats.",
    base_cost: 250, // Cost for buying & installing a commercial smart thermostat
    co2_factor: 0.37, // kg CO2 saved per kWh saved
    savings_factor: 0.15, // $ saved per kWh saved
    unit_name: "kWh",
    calculator_params: {
      annual_use_percentage: 0.40, // Heating/cooling represents ~40% of average commercial electricity usage
      reduction_efficiency: 0.10 // 10% savings on HVAC load
    },
    citations: ["EPA EnergyStar Commercial HVAC Benchmarks", "Lawrence Berkeley National Laboratory Report"]
  },
  {
    id: "energy_hvac_maintenance",
    category: "energy",
    title: "Perform Annual HVAC Tuning & Maintenance",
    description: "Implement a preventative maintenance schedule for your heating, ventilation, and air conditioning systems.",
    benchmark_text: "According to the American Society of Heating, Refrigerating and Air-Conditioning Engineers (ASHRAE), regular maintenance like filter changes, duct cleaning, and condenser coil tuning restores HVAC efficiency by 5% to 15%.",
    base_cost: 150, // Average cost of professional HVAC technician tuning
    co2_factor: 0.37, // kg CO2 saved per kWh
    savings_factor: 0.15, // $ saved per kWh
    unit_name: "kWh",
    calculator_params: {
      annual_use_percentage: 0.40, // Heating/cooling HVAC load
      reduction_efficiency: 0.08 // ~8% average efficiency gain
    },
    citations: ["ASHRAE Preventative Maintenance Standards", "US DOE Operations & Maintenance Guide"]
  },
  {
    id: "energy_appliance_upgrade",
    category: "energy",
    title: "Upgrade to EnergyStar Commercial Appliances",
    description: "Replace old refrigeration units, commercial ovens, or computer equipment with EnergyStar certified models.",
    benchmark_text: "EnergyStar certified commercial refrigerators and kitchen equipment are roughly 20-30% more efficient than standard models, leading to significant continuous baseline energy reduction.",
    base_cost: 1200, // Average cost of upgrading key appliances
    co2_factor: 0.37,
    savings_factor: 0.15,
    unit_name: "kWh",
    calculator_params: {
      annual_use_percentage: 0.15, // Appliances load
      reduction_efficiency: 0.25 // 25% efficiency gain
    },
    citations: ["EnergyStar Commercial Food Service Equipment Guide", "EPA Appliance Standards"]
  },

  // --- WASTE CATEGORY ---
  {
    id: "waste_recycle_program",
    category: "waste",
    title: "Implement a Multi-Stream Recycling System",
    description: "Establish marked recycling bins for cardboard, paper, plastic, and aluminum, and train staff on proper sorting.",
    benchmark_text: "The EPA reports that recycling cardboard and mixed paper reduces landfill waste volumes by up to 50% for typical retail/office spaces, cutting municipal waste hauling/tipping fees.",
    base_cost: 100, // Cost of labeled bins and signs
    co2_factor: 1.2, // kg CO2 saved per kg waste diverted from landfill (recycling offset)
    savings_factor: 0.08, // $ saved in haulage/tipping fees per kg diverted
    unit_name: "kg waste",
    calculator_params: {
      reduction_efficiency: 0.40 // 40% waste diversion to recycling
    },
    citations: ["US EPA Waste Reduction Model (WARM) 2023", "Solid Waste Association of North America (SWANA)"]
  },
  {
    id: "waste_compost_organics",
    category: "waste",
    title: "Launch Commercial Composting for Organics",
    description: "Separate food waste, coffee grounds, and compostable packaging to divert organic waste to local composting programs.",
    benchmark_text: "According to the World Resources Institute (WRI), food waste accounts for nearly 40% of restaurant waste streams. Diverting food waste to composting mitigates landfill methane emissions and avoids steep commercial disposal rates.",
    base_cost: 200, // Cost of commercial compost bins and starting pickup service
    co2_factor: 1.5, // kg CO2e saved per kg diverted (preventing methane from anaerobic decomposition in landfills)
    savings_factor: 0.12, // $ saved per kg (composting service is often cheaper than standard landfill tipping)
    unit_name: "kg food waste",
    calculator_params: {
      reduction_efficiency: 0.60 // Up to 60% of food waste can be composted in food services
    },
    citations: ["World Resources Institute Food Waste Report", "EPA Composting Benchmarks for Commercial Spaces"]
  },
  {
    id: "waste_paperless_operations",
    category: "waste",
    title: "Transition to Paperless Operations",
    description: "Use digital receipts, digital kitchen display systems, tablet-based menus, and cloud invoicing to minimize paper usage.",
    benchmark_text: "According to the Clean Air Council, offices and restaurants that transition to digital-first receipt and billing systems cut paper consumption by up to 80%, reducing supply costs and physical filing footprints.",
    base_cost: 300, // Cost of digital terminal or service setup
    co2_factor: 0.9, // kg CO2 saved per kg of paper saved (manufacturing + disposal)
    savings_factor: 2.50, // $ saved per kg of paper (purchasing costs + printing supplies)
    unit_name: "kg paper",
    calculator_params: {
      reduction_efficiency: 0.80 // 80% reduction in paper usage
    },
    citations: ["Clean Air Council Office Waste Study", "Environmental Paper Network Paper Calculator"]
  },

  // --- SUPPLY CHAIN CATEGORY ---
  {
    id: "supply_chain_local_sourcing",
    category: "supply_chain",
    title: "Transition to Local Sourcing",
    description: "Identify and partner with local suppliers within a 100-mile radius to reduce freight transportation distance.",
    benchmark_text: "According to the EPA, supply chain freight accounts for over 7% of US greenhouse gas emissions. Sourcing locally drastically cuts delivery mileage and emissions, while lowering expediting fees and lead times.",
    base_cost: 0, // Zero upfront cost, renegotiation of vendors
    co2_factor: 0.40, // kg CO2 saved per mile of transit reduced (average medium delivery truck)
    savings_factor: 1.20, // $ saved in freight charges per mile reduced
    unit_name: "delivery miles",
    calculator_params: {
      reduction_efficiency: 0.50 // Reduce overall supply chain mileage by 50%
    },
    citations: ["US EPA SmartWay Supply Chain Logistics", "MIT Center for Transportation & Logistics study"]
  },
  {
    id: "supply_chain_bulk_ordering",
    category: "supply_chain",
    title: "Consolidate Deliveries & Bulk Order",
    description: "Work with distributors to aggregate orders, reducing weekly delivery frequency.",
    benchmark_text: "Consolidating deliveries from three times a week to once a week reduces transport emissions by over 60%, while unlocking bulk purchase discounts and lowering packaging waste.",
    base_cost: 0,
    co2_factor: 0.40, // kg CO2 saved per transport mile reduced
    savings_factor: 1.50, // $ saved per mile (freight consolidation + admin + bulk discount estimation)
    unit_name: "delivery miles",
    calculator_params: {
      reduction_efficiency: 0.60 // 60% reduction in delivery frequency/distance
    },
    citations: ["Sustainable Logistics Consortium Benchmarks", "EPA SmartWay Transportation Guide"]
  },
  {
    id: "supply_chain_reusable_packaging",
    category: "supply_chain",
    title: "Adopt Reusable Shipping Crates",
    description: "Switch from single-use cardboard boxes and plastic wrap to durable, reusable plastic totes or pallets with suppliers.",
    benchmark_text: "The Reusable Packaging Association (RPA) reports that businesses implementing closed-loop reusable shipping container programs see packaging cost reductions of up to 50% and waste reductions of 70% over 3 years.",
    base_cost: 500, // Deposit or purchase of reusable crates
    co2_factor: 0.8, // kg CO2 saved per shipping container lifecycle
    savings_factor: 1.80, // $ saved in cardboard purchasing & disposal fees per shipment
    unit_name: "shipments",
    calculator_params: {
      reduction_efficiency: 0.70 // 70% cardboard waste reduction
    },
    citations: ["Reusable Packaging Association Whitepaper", "EPA Solid Waste Lifecycle Analysis"]
  }
];

// List of common stopwords to filter during RAG indexing/retrieval
const STOPWORDS = new Set([
  "the", "and", "to", "of", "in", "for", "a", "is", "on", "with", "at", "by", "from", 
  "an", "or", "as", "are", "we", "our", "us", "your", "my", "i", "it", "this", "that", 
  "business", "small", "operational", "data", "how", "what", "can", "should", "do"
]);

/**
 * Text Tokenizer
 * Splits text into lowercased alphanumeric tokens, filtering out stopwords.
 */
function tokenize(text) {
  if (!text) return [];
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "") // Remove punctuation
    .split(/\s+/)
    .filter(word => word.length > 2 && !STOPWORDS.has(word));
}

/**
 * Client-side RAG Retriever (Keyword Search with similarity scoring)
 * Matches query strings against document database fields.
 * 
 * @param {string} query - The search query
 * @param {string} [categoryFilter] - Optional category filter
 * @param {number} [limit=5] - Number of top documents to return
 * @returns {Array<Object>} List of documents sorted by match relevance score
 */
function retrieveSustainabilityDocs(query, categoryFilter = null, limit = 5) {
  const queryTokens = tokenize(query);
  
  if (queryTokens.length === 0) {
    let results = SUSTAINABILITY_DB;
    if (categoryFilter) {
      results = results.filter(doc => doc.category === categoryFilter);
    }
    return results.slice(0, limit);
  }

  const scoredDocs = SUSTAINABILITY_DB.map(doc => {
    const docText = `${doc.title} ${doc.category} ${doc.description} ${doc.benchmark_text} ${doc.citations.join(" ")}`;
    const docTokens = tokenize(docText);
    const tokenSet = new Set(docTokens);
    
    let score = 0;

    queryTokens.forEach(token => {
      if (tokenSet.has(token)) {
        score += 1.0;
        if (doc.title.toLowerCase().includes(token)) score += 1.5;
        if (doc.category.toLowerCase() === token) score += 2.0;
      } else {
        for (let docToken of tokenSet) {
          if (docToken.includes(token) || token.includes(docToken)) {
            score += 0.5;
            break;
          }
        }
      }
    });

    return {
      doc,
      score
    };
  });

  let filtered = scoredDocs;
  if (categoryFilter) {
    filtered = filtered.filter(item => item.doc.category === categoryFilter);
  }

  filtered.sort((a, b) => {
    if (b.score !== a.score) {
      return b.score - a.score;
    }
    return a.doc.id.localeCompare(b.doc.id);
  });

  return filtered
    .slice(0, limit)
    .map(item => ({
      ...item.doc,
      retrieval_score: item.score
    }));
}

// Export for module usage (and attach to window for client-side direct scripts compatibility)
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { SUSTAINABILITY_DB, retrieveSustainabilityDocs };
} else {
  window.SUSTAINABILITY_DB = SUSTAINABILITY_DB;
  window.retrieveSustainabilityDocs = retrieveSustainabilityDocs;
}
