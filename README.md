# EcoNudge — Local Sustainability Advisor for SMBs

EcoNudge is an interactive client-side web application designed to help small and medium-sized businesses (SMBs) run sustainability diagnostics. By combining baseline cost estimations with a local keyword-matching **RAG (Retrieval-Augmented Generation)** database, the application retrieves customized sustainability guidelines ("nudges") and projects their financial return on investment (ROI) and carbon offset metrics.

---

## 🚀 Key Features

*   **Business Profile Diagnostics**: Input operational baselines (energy bills, waste production, logistics mileage) to estimate carbon and cost footprints.
*   **Country & Currency Localization**: Built-in support for 6 key countries. Selecting a country dynamically updates form input indicators, database currencies, distance units (miles/km), and calculation constants:
    1.  **United States** (USD, $, miles)
    2.  **United Kingdom** (GBP, £, miles)
    3.  **Germany** (EUR, €, km)
    4.  **India** (INR, ₹, km)
    5.  **Canada** (CAD, $, km)
    6.  **Australia** (AUD, $, km)
*   **Hybrid AI Advisor Engine**: Connects to the **Google Gemini API** (e.g., `gemini-2.5-flash`) via structured JSON output configurations to analyze local profiles and retrieved corpus data. Fallback heuristics run automatically in **Demo Mode** if no API key is specified.
*   **Interactive ROI Modelling**: Move implementation sliders (0% to 100%) to instantly update project payoff math, 5-year cumulative ROI graphs, and impact breakdown charts (powered by Chart.js).
*   **Sustainability Practice Database Explorer**: Filter and search the local benchmark corpus, viewing localized cost estimations and citations.
*   **PDF Audit Export**: Generate and download a formatted, print-ready PDF audit report including executive summaries, KPIs, and references using `html2pdf.js`.

---

## 📂 Project Structure

```text
EcoNudge/
├── index.html       # Dynamic UI Shell, Dashboard, DB Explorer, & printable PDF layout
├── style.css        # Premium UI design, styling tokens, dark/light theme properties
├── app.js           # Orchestrates application state, UI bindings, and the Gemini API agent
├── db.js            # Hardcoded sustainability practice database & client keyword-matching retriever
├── calculator.js    # Financial modeling, localized rates, baseline and nudge savings engine
└── README.md        # Documentation and local setup instructions
```

---

## 💻 How to Execute Local Code

Since EcoNudge is built using pure frontend web standards (HTML5, Vanilla CSS, and JavaScript) without heavy build chains, launching it is extremely straightforward.

### Method 1: Direct File Launch (No Setup Required)
1. Navigate to the `EcoNudge/` directory on your system.
2. Double-click the `index.html` file to open it directly in any modern web browser (Chrome, Edge, Firefox, Safari).
3. *Note: Browser security policies may occasionally restrict local storage caching or fetch calls on some browser versions when using the `file://` protocol. If you experience errors, use Method 2 or 3.*

### Method 2: Python Local Server (Recommended)
If you have Python installed, you can start a local server instantly:
1. Open terminal/Command Prompt in the project folder `d:\EcoNudge`.
2. Run the following command:
   ```bash
   python -m http.server 8000
   ```
3. Open your browser and navigate to: `http://localhost:8000`

### Method 3: Node.js Local Server
If you have Node.js installed, you can use `npx` to serve the static folder:
1. Open your terminal in the project folder.
2. Run either of the following commands:
   * Using `serve`:
     ```bash
     npx serve ./
     ```
   * Using `live-server` (automatic reload):
     ```bash
     npx live-server
     ```
3. Open your browser to the URL displayed in the console logs (usually `http://localhost:3000` or `http://127.0.0.1:8080`).

### Method 4: VS Code "Live Server" Extension
If using Visual Studio Code:
1. Install the extension **Live Server** by Ritwick Dey.
2. Open the `EcoNudge` folder in VS Code.
3. Click the **Go Live** button in the status bar at the bottom right.
4. The page will launch automatically in your default browser.

---

## 🔑 Gemini AI Configuration

To unlock real AI analysis:
1. Click the **Settings Gear Icon** at the top right of the dashboard.
2. Enter your **Google Gemini API Key**.
3. Choose your preferred model (e.g., `gemini-2.5-flash`).
4. Click **Save Settings**.
5. *Security Notice*: The key is saved locally in your browser's private `localStorage` cache. It is only sent directly to standard secure Google developer endpoints (`https://generativelanguage.googleapis.com`) and never shared elsewhere.
