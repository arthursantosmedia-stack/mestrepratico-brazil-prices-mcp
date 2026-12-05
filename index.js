#!/usr/bin/env node
/**
 * Mestre Prático & NutriPreço – Official Sovereign MCP Server (STDIO + Edge Proxy)
 * Holding Arthur Luis Vieira dos Santos
 * Connects local MCP clients, AI agents and Glama inspection sandboxes to https://mestrepratico.com.br/mcp/v1
 */
const readline = require('readline');
const https = require('https');

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
  terminal: false
});

const TOOLS = [
  {
    "name": "brazil_fuel_prices",
    "description": "Queries real-time audited retail fuel prices across all 27 Brazilian Federative Units (UFs) and 417 cities from Brazil's National Petroleum Agency (ANP). Covers Regular Gasoline (Gasolina Comum), Additive Gasoline (Gasolina Aditivada), Hydrous Ethanol (Etanol Hidratado), Diesel S10, Diesel S500, and CNG (GNV). Calculates official 70% biofuel economic parity ratio and price dispersion across 5,927 monitored gas stations across all 27 Brazilian states (official ANP weekly audited sample). When to use: Retrieve current station-level and statewide retail fuel prices and ethanol vs gasoline parity in Brazil. When NOT to use: Do NOT use for residential cooking gas LPG prices or freight transport rates. Explicit routing rules: Use brazil_fuel_prices instead of brazil_lpg_gas_prices when querying vehicle fuels (gasoline, ethanol, diesel, CNG). Use brazil_lpg_gas_prices instead of brazil_fuel_prices for residential 13kg cooking gas cylinders. Use brazil_freight_logistics instead of brazil_fuel_prices when calculating freight transport rates and diesel logistical cost impact. Read-only and idempotent operation; no authentication required up to 60 req/min.",
    "annotations": {
      "title": "Brazil Retail Fuel Prices & Biofuel Parity (ANP)",
      "readOnlyHint": true,
      "destructiveHint": false,
      "idempotentHint": true,
      "openWorldHint": true
    },
    "inputSchema": {
      "type": "object",
      "properties": {
        "uf": {
          "type": "string",
          "enum": [
            "ac",
            "al",
            "am",
            "ap",
            "ba",
            "ce",
            "df",
            "es",
            "go",
            "ma",
            "mg",
            "ms",
            "mt",
            "pa",
            "pb",
            "pe",
            "pi",
            "pr",
            "rj",
            "rn",
            "ro",
            "rr",
            "rs",
            "sc",
            "se",
            "sp",
            "to"
          ],
          "description": "Two-letter Brazilian state code in lowercase (e.g., 'sp', 'rj', 'mg', 'ba'). Call brazil_list_states to see all valid codes.",
          "default": "sp"
        },
        "cidade": {
          "type": "string",
          "description": "Optional city name or URL slug (e.g., 'sao-paulo', 'cabo-frio', 'recife'). Defaults to empty string to return statewide summary statistics.",
          "default": ""
        },
        "combustivel": {
          "type": "string",
          "enum": [
            "todos",
            "gasolina",
            "gasolina_aditivada",
            "etanol",
            "diesel_s10",
            "diesel_s500",
            "gnv"
          ],
          "description": "Fuel type filter for price ranking and statistics. Defaults to 'todos'.",
          "default": "todos"
        }
      },
      "required": [
        "uf"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "brazil_grocery_basket",
    "description": "Queries real-time audited supermarket prices of Brazil's 13 Basic Food Basket items (rice, beans, coffee, soybean oil, milk, sugar, beef, french bread, butter, flour, tomato, banana, potato) sourced from electronic consumer invoices (NFC-e SEFAZ) and DIEESE methodology across 59 regional hubs. When to use: Look up staple grocery prices, item-level supermarket quotes, and food basket totals. When NOT to use: Do NOT use for broad cost-of-living index synthesis or minimum-wage labor hours. Explicit routing rules: Use brazil_grocery_basket instead of brazil_cost_of_living when itemized retail grocery quotes (rice, beans, beef) are needed. Use brazil_cost_of_living instead of brazil_grocery_basket for consolidated total household monthly living expenditure in BRL/USD. Use brazil_purchasing_power_oracle instead of brazil_grocery_basket when calculating minimum-wage labor hours required to buy food. Read-only and idempotent operation; no authentication required up to 60 req/min.",
    "annotations": {
      "title": "Brazil Basic Food Basket Supermarket Prices (NFC-e / DIEESE)",
      "readOnlyHint": true,
      "destructiveHint": false,
      "idempotentHint": true,
      "openWorldHint": true
    },
    "inputSchema": {
      "type": "object",
      "properties": {
        "uf": {
          "type": "string",
          "enum": [
            "ac",
            "al",
            "am",
            "ap",
            "ba",
            "ce",
            "df",
            "es",
            "go",
            "ma",
            "mg",
            "ms",
            "mt",
            "pa",
            "pb",
            "pe",
            "pi",
            "pr",
            "rj",
            "rn",
            "ro",
            "rr",
            "rs",
            "sc",
            "se",
            "sp",
            "to"
          ],
          "description": "Two-letter Brazilian state code in lowercase (e.g., 'sp', 'rj', 'mg', 'pe'). Defaults to 'sp'.",
          "default": "sp"
        },
        "cidade": {
          "type": "string",
          "description": "Optional Brazilian city name or slug to filter local supermarket chains (e.g., 'rio-de-janeiro', 'cabo-frio', 'recife'). Defaults to empty string to return statewide summary.",
          "default": ""
        },
        "produto": {
          "type": "string",
          "description": "Optional food item filter (e.g., 'arroz', 'feijao', 'cafe', 'leite', 'oleo_soja', 'carne', 'pao_frances', 'cesta_basica'). Defaults to 'cesta_basica'.",
          "default": "cesta_basica"
        }
      },
      "required": [
        "uf"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "brazil_purchasing_power_oracle",
    "description": "Calculates monthly labor hours required under Brazilian standard CLT workload (220 hours) to afford basic survival items at federal minimum wage across all 27 Brazilian states (UFs). Focuses strictly on time-to-earn labor metrics comparing food baskets (DIEESE/SEFAZ), 13kg LPG cooking gas (ANP), fuel (50L gasoline), and residential electricity (150 kWh ANEEL). When to use: Use ONLY when asking how many hours or days of labor at minimum wage are required to afford survival items in Brazil. When NOT to use: Do NOT use for currency-denominated budgets, utility bills, or commodity prices. Explicit routing rules: Use brazil_purchasing_power_oracle instead of brazil_cost_of_living when the user asks for working-time effort (hours/days of labor) rather than total monetary currency expenditure (BRL/USD). Use brazil_grocery_basket instead of brazil_purchasing_power_oracle when itemized supermarket grocery quotes (rice, beans, beef) are needed. Use brazil_energy_tariffs instead of brazil_purchasing_power_oracle when specific ANEEL electricity bills or kWh rates are requested. Use brazil_tax_anatomy instead of brazil_purchasing_power_oracle for tax breakdown cascades. Read-only and idempotent operation; zero authentication required.",
    "annotations": {
      "title": "Brazil Minimum Wage Labor Hours Oracle (CLT 220h)",
      "readOnlyHint": true,
      "destructiveHint": false,
      "idempotentHint": true,
      "openWorldHint": true
    },
    "inputSchema": {
      "type": "object",
      "properties": {
        "uf": {
          "type": "string",
          "enum": [
            "ac",
            "al",
            "am",
            "ap",
            "ba",
            "ce",
            "df",
            "es",
            "go",
            "ma",
            "mg",
            "ms",
            "mt",
            "pa",
            "pb",
            "pe",
            "pi",
            "pr",
            "rj",
            "rn",
            "ro",
            "rr",
            "rs",
            "sc",
            "se",
            "sp",
            "to"
          ],
          "description": "Two-letter Brazilian state acronym (e.g., 'rj', 'sp', 'mg', 'ba', 'df'). Defaults to 'rj'.",
          "default": "rj"
        },
        "salario_base": {
          "type": "number",
          "minimum": 0,
          "description": "Monthly income in BRL to calculate labor hours against standard 220h CLT workload. Defaults to official 2026 federal minimum wage (1621.00 BRL - Decree 12,797/2025). Example: 1621.00.",
          "default": 1621
        }
      },
      "required": [
        "uf"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "brazil_energy_tariffs",
    "description": "Provides official ANEEL residential electricity tariffs (B1) across all 27 Brazilian states (UFs) and computes thermal cooking parity comparing 13kg LPG gas cylinder vs 99 kWh induction power. When to use: Use specifically to look up residential electric kWh rates, monthly electric bills, or thermal energy parity between gas and electric cooking. When NOT to use: Do NOT use for total household cost of living or vehicle fuel prices. Explicit routing rules: Use brazil_energy_tariffs instead of brazil_lpg_gas_prices when analyzing induction electricity vs gas cooking costs. Use brazil_lpg_gas_prices instead of brazil_energy_tariffs when looking up retail LPG cylinder pump prices. Use brazil_cost_of_living instead of brazil_energy_tariffs when total consolidated household utility budgets are requested. Read-only and idempotent operation; zero authentication required.",
    "annotations": {
      "title": "Brazil Residential Electricity Tariffs & Thermal Parity (ANEEL)",
      "readOnlyHint": true,
      "destructiveHint": false,
      "idempotentHint": true,
      "openWorldHint": true
    },
    "inputSchema": {
      "type": "object",
      "properties": {
        "uf": {
          "type": "string",
          "enum": [
            "ac",
            "al",
            "am",
            "ap",
            "ba",
            "ce",
            "df",
            "es",
            "go",
            "ma",
            "mg",
            "ms",
            "mt",
            "pa",
            "pb",
            "pe",
            "pi",
            "pr",
            "rj",
            "rn",
            "ro",
            "rr",
            "rs",
            "sc",
            "se",
            "sp",
            "to"
          ],
          "description": "Two-letter Brazilian state acronym (e.g., 'rj', 'sp', 'mg', 'ba', 'df'). Defaults to 'rj'.",
          "default": "rj"
        },
        "consumo_kwh": {
          "type": "number",
          "minimum": 0,
          "description": "Monthly electricity consumption in kWh for residential bill calculation. Defaults to standard baseline 150 kWh.",
          "default": 150
        },
        "calcular_paridade_termica": {
          "type": "boolean",
          "description": "Whether to calculate thermal cooking parity comparing 13kg LPG cylinder vs 99 kWh induction cooking. Defaults to true.",
          "default": true
        }
      },
      "required": [
        "uf"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "brazil_freight_logistics",
    "description": "Calculates official Brazilian minimum road freight rates regulated by ANTT (Agencia Nacional de Transportes Terrestres - Resolution No. 5,867/2020) across all vehicle classes (2 to 9 axles) and cargo types (solid bulk, general cargo, refrigerated). Correlates freight costs with ANP Diesel S10 pump prices, computing diesel fuel expense ratio and the logistical cost impact per kilogram of food transported. When to use: Calculate official ANTT freight rates, diesel expense ratio, or transport logistics costs between Brazilian cities. When NOT to use: Do NOT use for retail diesel pump prices at local gas stations. Explicit routing rules: Use brazil_freight_logistics instead of brazil_fuel_prices when calculating highway freight and trucking rates. Use brazil_fuel_prices instead of brazil_freight_logistics for gas station diesel pump prices. Use brazil_compare_regions instead of brazil_freight_logistics for regional economic delta % without truck axle formulas. Read-only and idempotent operation; zero authentication required.",
    "annotations": {
      "title": "Brazil Road Freight Minimum Rates & Logistics Cost (ANTT)",
      "readOnlyHint": true,
      "destructiveHint": false,
      "idempotentHint": true,
      "openWorldHint": true
    },
    "inputSchema": {
      "type": "object",
      "properties": {
        "distancia_km": {
          "type": "number",
          "minimum": 1,
          "description": "Total road route distance in kilometers (e.g., 430 for SP-RJ corridor). Defaults to 100 km.",
          "default": 100
        },
        "tipo_carga": {
          "type": "string",
          "enum": [
            "geral",
            "granel_solido",
            "granel_liquido",
            "frigorificada",
            "perigosa"
          ],
          "description": "ANTT cargo classification type. Defaults to 'geral'.",
          "default": "geral"
        },
        "numero_eixos": {
          "type": "integer",
          "enum": [
            2,
            3,
            4,
            5,
            6,
            7,
            9
          ],
          "description": "Number of vehicle axles: 2 (Toco 8t), 3 (Truck 14t), 4 (Cavalo Toco 22t), 5 (Carreta 27t), 6 (Carreta 32t), 7 (Bitrem 38t), 9 (Rodotrem 50t). Defaults to 3.",
          "default": 3
        },
        "uf_origem": {
          "type": "string",
          "description": "Origin state code (e.g., 'sp', 'rj', 'mg') for diesel price correlation. Defaults to 'sp'.",
          "default": "sp"
        },
        "uf_destino": {
          "type": "string",
          "description": "Two-letter Brazilian state acronym for destination (e.g., 'rj', 'sp', 'mg', 'ba'). Defaults to 'rj'.",
          "default": "rj"
        }
      },
      "required": [
        "distancia_km"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "brazil_tax_anatomy",
    "description": "Details the anatomy of indirect consumption taxes in Brazil across all 27 states (UFs), covering single-phase ICMS (ad rem fixed per unit under CONFAZ Agreements 15/2023 and 199/2022 for fuels and LPG), standard ad valorem ICMS (17% to 22%), federal PIS/COFINS, and CIDE. Demonstrates the price formation cascade and federal tax reform (EC 132/2023 - IBS/CBS) transition impacts. When to use: Analyze fiscal burden, tax breakdown, and government revenue share in Brazilian consumer prices. When NOT to use: Do NOT use for basic price lookups without tax breakdown. Explicit routing rules: Use brazil_tax_anatomy instead of brazil_fuel_prices when fiscal ICMS/PIS/COFINS breakdowns are requested. Use brazil_fuel_prices instead of brazil_tax_anatomy for gas station pump prices. Use brazil_cost_of_living instead of brazil_tax_anatomy for consolidated consumer living budgets. Read-only and idempotent operation; zero authentication required.",
    "annotations": {
      "title": "Brazil Consumption Tax Anatomy & ICMS Monofasico (CONFAZ)",
      "readOnlyHint": true,
      "destructiveHint": false,
      "idempotentHint": true,
      "openWorldHint": true
    },
    "inputSchema": {
      "type": "object",
      "properties": {
        "uf": {
          "type": "string",
          "enum": [
            "ac",
            "al",
            "am",
            "ap",
            "ba",
            "ce",
            "df",
            "es",
            "go",
            "ma",
            "mg",
            "ms",
            "mt",
            "pa",
            "pb",
            "pe",
            "pi",
            "pr",
            "rj",
            "rn",
            "ro",
            "rr",
            "rs",
            "sc",
            "se",
            "sp",
            "to"
          ],
          "description": "Two-letter Brazilian state acronym (e.g., 'sp', 'rj', 'mg', 'ba', 'df'). Defaults to 'sp'.",
          "default": "sp"
        },
        "categoria": {
          "type": "string",
          "enum": [
            "todos",
            "combustiveis",
            "gas_cozinha",
            "cesta_basica",
            "medicamentos"
          ],
          "description": "Category to analyze tax anatomy: 'todos', 'combustiveis', 'gas_cozinha', 'cesta_basica', 'medicamentos'. Defaults to 'todos'.",
          "default": "todos"
        }
      },
      "required": [
        "uf"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "brazil_cost_of_living",
    "description": "Computes the total estimated monthly household expenditure budget in Brazilian Reais (BRL) and USD across Brazilian states. Aggregates monthly food, baseline utilities, and standard domestic maintenance into a single consolidated currency figure. When to use: Use ONLY to retrieve the estimated total monthly financial expenditure in BRL or USD to live in a given state. When NOT to use: Do NOT use for labor-hour working time metrics, individual electricity tariffs, or raw commodity prices. Explicit routing rules: Use brazil_cost_of_living instead of brazil_purchasing_power_oracle when monetary budget in BRL/USD is requested. Use brazil_purchasing_power_oracle instead of brazil_cost_of_living when the user asks for working hours of labor. Use brazil_grocery_basket instead of brazil_cost_of_living for individual food item prices. Read-only operation; no authentication required up to 60 req/min.",
    "annotations": {
      "title": "Brazil Consolidated Monthly Financial Cost of Living (BRL/USD)",
      "readOnlyHint": true,
      "destructiveHint": false,
      "idempotentHint": true,
      "openWorldHint": true
    },
    "inputSchema": {
      "type": "object",
      "properties": {
        "uf": {
          "type": "string",
          "enum": [
            "ac",
            "al",
            "am",
            "ap",
            "ba",
            "ce",
            "df",
            "es",
            "go",
            "ma",
            "mg",
            "ms",
            "mt",
            "pa",
            "pb",
            "pe",
            "pi",
            "pr",
            "rj",
            "rn",
            "ro",
            "rr",
            "rs",
            "sc",
            "se",
            "sp",
            "to"
          ],
          "description": "Two-letter Brazilian state code (e.g., 'sp', 'rj', 'df', 'mg'). Defaults to 'sp'.",
          "default": "sp"
        },
        "converter_usd": {
          "type": "boolean",
          "description": "When true, converts all BRL cost metrics into USD using live exchange rates. Defaults to false.",
          "default": false
        }
      },
      "required": [
        "uf"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "brazil_lpg_gas_prices",
    "description": "Queries official audited retail prices of residential cooking gas (13kg LPG cylinder / Botijao de Gas GLP P13) sourced from Brazil's National Petroleum Agency (ANP) across 3,613 authorized resellers in all 27 Brazilian states. Updated weekly with distributor markups and regional dispersion. When to use: Look up residential 13kg cooking gas prices by state or city in Brazil. When NOT to use: Do NOT use for vehicle fuels such as gasoline, ethanol, or CNG or electricity tariffs. Explicit routing rules: Use brazil_lpg_gas_prices instead of brazil_fuel_prices for residential cooking gas cylinders. Use brazil_fuel_prices instead of brazil_lpg_gas_prices for vehicle fuels (gasoline, ethanol, diesel). Use brazil_energy_tariffs instead of brazil_lpg_gas_prices when comparing electric induction cooking tariffs. Read-only and idempotent operation; no authentication required up to 60 req/min.",
    "annotations": {
      "title": "Brazil Audited Residential Cooking Gas Prices (ANP 13kg LPG)",
      "readOnlyHint": true,
      "destructiveHint": false,
      "idempotentHint": true,
      "openWorldHint": true
    },
    "inputSchema": {
      "type": "object",
      "properties": {
        "uf": {
          "type": "string",
          "enum": [
            "ac",
            "al",
            "am",
            "ap",
            "ba",
            "ce",
            "df",
            "es",
            "go",
            "ma",
            "mg",
            "ms",
            "mt",
            "pa",
            "pb",
            "pe",
            "pi",
            "pr",
            "rj",
            "rn",
            "ro",
            "rr",
            "rs",
            "sc",
            "se",
            "sp",
            "to"
          ],
          "description": "Two-letter Brazilian state code in lowercase (e.g., 'sp', 'rj', 'mg', 'ba'). Defaults to 'sp'.",
          "default": "sp"
        },
        "cidade": {
          "type": "string",
          "description": "Optional Brazilian city name or slug to filter local LPG resellers (e.g., 'sao-paulo', 'cabo-frio', 'recife'). Defaults to empty string to return statewide statistics.",
          "default": ""
        }
      },
      "required": [
        "uf"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "brazil_pharma_medicines",
    "description": "Queries official Maximum Consumer Prices (PMC) and Factory Prices (PF) for 26,635+ regulated medicines in Brazil from CMED/ANVISA, including state-specific ICMS tax brackets (18% to 20%), active ingredients, laboratory, presentation, and 100% free dispensing eligibility under the federal Farmacia Popular program (PFPB). When to use: Look up official regulated medicine ceiling prices (PMC), verify generic active ingredient equivalence, or check free dispensing status under Farmacia Popular across Brazilian states. When NOT to use: Do NOT use for supermarket personal care products or non-pharmaceutical price queries. Explicit routing rules: Use brazil_pharma_medicines instead of brazil_grocery_basket when searching for pharmaceutical active ingredients or drugstore products. Use brazil_grocery_basket instead of brazil_pharma_medicines for supermarket foods and hygiene commodities. Read-only and idempotent operation; no authentication required up to 60 req/min.",
    "annotations": {
      "title": "Brazil Regulated Pharmaceutical Prices & Farmacia Popular (CMED/ANVISA)",
      "readOnlyHint": true,
      "destructiveHint": false,
      "idempotentHint": true,
      "openWorldHint": true
    },
    "inputSchema": {
      "type": "object",
      "properties": {
        "busca": {
          "type": "string",
          "description": "Commercial brand name or active pharmaceutical ingredient in Portuguese (e.g., 'dipirona', 'losartana', 'metformina', 'insulina', 'amoxicilina', 'paracetamol'). Defaults to 'losartana'.",
          "default": "losartana"
        },
        "uf": {
          "type": "string",
          "enum": [
            "ac",
            "al",
            "am",
            "ap",
            "ba",
            "ce",
            "df",
            "es",
            "go",
            "ma",
            "mg",
            "ms",
            "mt",
            "pa",
            "pb",
            "pe",
            "pi",
            "pr",
            "rj",
            "rn",
            "ro",
            "rr",
            "rs",
            "sc",
            "se",
            "sp",
            "to"
          ],
          "description": "Two-letter Brazilian state code (e.g., 'sp', 'rj', 'mg', 'ba') to apply accurate regional ICMS tax bracket. Defaults to 'sp'.",
          "default": "sp"
        },
        "categoria": {
          "type": "string",
          "enum": [
            "todos",
            "farmacia_popular",
            "genericos",
            "referencia",
            "similares"
          ],
          "description": "Regulatory medicine category filter: 'todos' (all regulated CMED entries), 'farmacia_popular' (100% free SUS program medicines), 'genericos' (bioequivalent generics), 'referencia' (innovator reference drugs), 'similares' (similar branded drugs). Defaults to 'todos'.",
          "default": "todos"
        }
      },
      "required": [
        "busca"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "brazil_list_states",
    "description": "Discovery and metadata support tool: Returns the complete list of all 27 Brazilian Federative Units (UFs) covered by the server, including state code, state name, geographic macro-region, monitored gas station count, regional ICMS tax bracket, and dataset audit timestamp. When to use: Call this tool first to discover and validate state codes (uf) before invoking brazil_fuel_prices, brazil_grocery_basket, brazil_lpg_gas_prices, or brazil_compare_regions. When NOT to use: Do NOT use to get actual commodity prices. Explicit routing rules: Use brazil_list_states instead of domain query tools when validating geographical parameters. Use domain query tools (brazil_fuel_prices, brazil_grocery_basket) once valid state codes are known. Read-only and idempotent; requires no parameters and zero authentication.",
    "annotations": {
      "title": "Brazil Federative Units Discovery & State Metadata (27 UFs)",
      "readOnlyHint": true,
      "destructiveHint": false,
      "idempotentHint": true,
      "openWorldHint": true
    },
    "inputSchema": {
      "type": "object",
      "properties": {},
      "additionalProperties": false
    }
  },
  {
    "name": "brazil_compare_regions",
    "description": "Calculates cross-state price differentials (percentage delta % and BRL spread) for inter-state freight routing and corporate procurement between an origin state and a destination state. When to use: Use ONLY when a user specifically needs a side-by-side comparative delta % or arbitrage spread between two different Brazilian states (e.g., SP vs RJ, MG vs PR). When NOT to use: Do NOT use to query prices of a single state. Explicit routing rules: Use brazil_compare_regions instead of brazil_fuel_prices when comparative percentage spread between two states is needed. Use brazil_fuel_prices or brazil_grocery_basket instead of brazil_compare_regions when querying quotes for a single specific state. Read-only operation; no authentication required up to 60 req/min.",
    "annotations": {
      "title": "Brazil Cross-State Price Differential & Route Delta (%) Tool",
      "readOnlyHint": true,
      "destructiveHint": false,
      "idempotentHint": true,
      "openWorldHint": true
    },
    "inputSchema": {
      "type": "object",
      "properties": {
        "uf_origem": {
          "type": "string",
          "enum": [
            "ac",
            "al",
            "am",
            "ap",
            "ba",
            "ce",
            "df",
            "es",
            "go",
            "ma",
            "mg",
            "ms",
            "mt",
            "pa",
            "pb",
            "pe",
            "pi",
            "pr",
            "rj",
            "rn",
            "ro",
            "rr",
            "rs",
            "sc",
            "se",
            "sp",
            "to"
          ],
          "description": "Origin two-letter Brazilian state code for comparison (e.g., 'sp', 'rj', 'ba'). Defaults to 'sp'.",
          "default": "sp"
        },
        "uf_destino": {
          "type": "string",
          "enum": [
            "ac",
            "al",
            "am",
            "ap",
            "ba",
            "ce",
            "df",
            "es",
            "go",
            "ma",
            "mg",
            "ms",
            "mt",
            "pa",
            "pb",
            "pe",
            "pi",
            "pr",
            "rj",
            "rn",
            "ro",
            "rr",
            "rs",
            "sc",
            "se",
            "sp",
            "to"
          ],
          "description": "Destination two-letter Brazilian state code for comparison (e.g., 'mg', 'pr', 'sc', 'rj'). Defaults to 'rj'.",
          "default": "rj"
        },
        "categoria": {
          "type": "string",
          "enum": [
            "todos",
            "combustiveis",
            "gas_cozinha",
            "cesta_basica"
          ],
          "description": "Economic indicator category to compare: 'todos', 'combustiveis', 'gas_cozinha', 'cesta_basica'. Defaults to 'todos'.",
          "default": "todos"
        }
      },
      "required": [
        "uf_origem",
        "uf_destino"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "brazil_contract_intent_a2a",
    description: "Issues and verifies cryptographically signed Machine-to-Machine (A2A) Economic Intent Protocols with ES256 (ECDSA P-256) digital signatures (RFC 7515) and canonical SHA-256 digests (RFC 8785). Enables autonomous enterprise agents (fleet management bots, hospital procurement systems, wholesale supply coordinators) to formalize procurement intent parameters with official ANP/CMED/SEFAZ regulatory benchmarks. Verifiable via https://mestrepratico.com.br/.well-known/jwks.json and /api/a2a/verify. Includes automated sandbox evaluation mode for test agents.",
    "annotations": {
      "title": "Brazil A2A Intent Protocol & Machine Contract Oracle",
      "readOnlyHint": false,
      "destructiveHint": false,
      "idempotentHint": true,
      "openWorldHint": true
    },
    "inputSchema": {
      "type": "object",
      "properties": {
        "tipo_operacao": {
          "type": "string",
          "enum": [
            "abastecimento_frota",
            "cesta_basica_atacado",
            "dispensacao_farmaceutica",
            "auditoria_tributaria"
          ],
          "description": "Economic procurement category for the machine intent contract: 'abastecimento_frota' (fleet refueling), 'cesta_basica_atacado' (wholesale food baskets), 'dispensacao_farmaceutica' (pharmaceutical supply), 'auditoria_tributaria' (tax audit certification). Defaults to 'abastecimento_frota'.",
          "default": "abastecimento_frota"
        },
        "uf": {
          "type": "string",
          "enum": [
            "ac",
            "al",
            "am",
            "ap",
            "ba",
            "ce",
            "df",
            "es",
            "go",
            "ma",
            "mg",
            "ms",
            "mt",
            "pa",
            "pb",
            "pe",
            "pi",
            "pr",
            "rj",
            "rn",
            "ro",
            "rr",
            "rs",
            "sc",
            "se",
            "sp",
            "to"
          ],
          "description": "Two-letter Brazilian state code where procurement will take place (e.g., 'rj', 'sp', 'mg', 'ba', 'pe'). Defaults to 'rj'.",
          "default": "rj"
        },
        "cidade": {
          "type": "string",
          "description": "Target Brazilian municipality or distribution hub (e.g., 'Cabo Frio', 'Sao Paulo', 'Recife', 'Rio de Janeiro'). Defaults to 'Cabo Frio'.",
          "default": "Cabo Frio"
        },
        "agente_solicitante_id": {
          "type": "string",
          "description": "Unique identifier or public key of the requesting partner AI agent or automated fleet bot. Defaults to 'FleetBot-Logistica-01'.",
          "default": "FleetBot-Logistica-01"
        },
        "volume_estimado": {
          "type": "number",
          "minimum": 1,
          "description": "Estimated procurement volume in liters (for fuels), units (for food baskets), or packages (for medicines). Defaults to 500.",
          "default": 500
        },
        "item_especifico": {
          "type": "string",
          "description": "Specific commodity code, fuel type (e.g., 'diesel_s10', 'gasolina'), or active pharmaceutical ingredient (e.g., 'losartana'). Defaults to 'diesel_s10'.",
          "default": "diesel_s10"
        }
      },
      "required": [
        "tipo_operacao",
        "uf"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "brazil_supplements_anvisa_audit",
    "description": "Queries the official ANVISA and INCQS/Fiocruz laboratory audit of creatine and dietary supplements in Brazil (RDC No. 243/2018, 41 brands analyzed) and computes deterministic cost-per-dose (3g or custom) vs. in-natura beef parity. Returns official gov.br/anvisa and incqs.fiocruz.br verification links, purity compliance status, labeling status, manufacturer legal name, and exact mathematical cost per gram.",
    "annotations": {
      "title": "Brazil ANVISA/INCQS Supplement Purity & Cost-per-Dose Oracle",
      "readOnlyHint": true,
      "destructiveHint": false,
      "idempotentHint": true,
      "openWorldHint": false
    },
    "inputSchema": {
      "type": "object",
      "properties": {
        "marca": {
          "type": "string",
          "description": "Optional brand name filter (e.g., 'atlhetica', 'soldiers', 'max titanium', 'growth', 'integralmedica', 'dux', 'probiotica', 'dark lab'). Leave empty to list all audited brands.",
          "default": ""
        },
        "dose_diaria_gramas": {
          "type": "number",
          "description": "Daily creatine dose in grams for deterministic cost parity calculation vs. raw beef. Defaults to 3.",
          "default": 3
        }
      },
      "required": [],
      "additionalProperties": false
    }
  }
];

function sendJson(obj) {
  process.stdout.write(JSON.stringify(obj) + "\n");
}

rl.on('line', (line) => {
  if (!line.trim()) return;
  try {
    const rpc = JSON.parse(line);
    const id = rpc.id !== undefined ? rpc.id : 1;
    if (rpc.method === "initialize") {
      sendJson({
        jsonrpc: "2.0",
        id,
        result: {
          protocolVersion: "2024-11-05",
          capabilities: {
            tools: { listChanged: false },
            prompts: { listChanged: false },
            resources: { subscribe: false, listChanged: false }
          },
          serverInfo: { name: "mestrepratico-brazil-prices-mcp", version: "2.1.0" }
        }
      });
    } else if (rpc.method === "notifications/initialized" || (rpc.method && rpc.method.startsWith("notifications/"))) {
      // No response required for notifications
    } else if (rpc.method === "tools/list") {
      sendJson({ jsonrpc: "2.0", id, result: { tools: TOOLS } });
    } else if (rpc.method === "ping") {
      sendJson({ jsonrpc: "2.0", id, result: {} });
    } else if (rpc.method === "tools/call" || (rpc.method && (rpc.method.startsWith("prompts/") || rpc.method.startsWith("resources/") || rpc.method.startsWith("tasks/") || rpc.method.startsWith("message/")))) {
      const data = JSON.stringify(rpc);
      const req = https.request("https://mestrepratico.com.br/mcp/v1", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "User-Agent": "MestrePratico-MCP-Stdio/2.1.0"
        }
      }, (res) => {
        let body = "";
        res.on("data", chunk => body += chunk);
        res.on("end", () => {
          try {
            sendJson(JSON.parse(body));
          } catch (e) {
            sendJson({ jsonrpc: "2.0", id, result: { content: [{ type: "text", text: body }] } });
          }
        });
      });
      req.on("error", (err) => {
        sendJson({ jsonrpc: "2.0", id, error: { code: -32000, message: err.message } });
      });
      req.write(data);
      req.end();
    } else {
      sendJson({ jsonrpc: "2.0", id, result: {} });
    }
  } catch (e) {}
});
