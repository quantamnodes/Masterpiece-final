/**
 * TITAN LOCAL CORE — Procedural 151-item offline database
 * Runs ONCE on initial load, persists to axiom_local_core.
 * All prices stored in USD (displayed as BDT by formatBDT).
 */
import type { LocalProduct } from "@/types/product";

export const LS_CORE = "axiom_local_core";

function sl(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}
function sku(id: number, cat: string): string {
  return `AXM-${cat.slice(0, 3).toUpperCase()}-${String(id).padStart(4, "0")}`;
}
function sp(pairs: [string, string][]): Array<{ name: string; value: string }> {
  return pairs.map(([name, value]) => ({ name, value }));
}
function make(
  id: number,
  name: string,
  category: string,
  categorySlug: string,
  price: number,
  stock: number,
  desc: string,
  specPairs: [string, string][],
  image: string,
  badge: string | null = null,
  sale: number | null = null,
  tags: string[] = [],
): LocalProduct {
  return {
    id,
    name,
    slug: sl(name),
    category,
    categorySlug,
    shortDescription: desc,
    description: desc,
    basePrice: price,
    salePrice: sale,
    stock,
    sku: sku(id, categorySlug),
    imageUrl: image,
    badge,
    specs: sp(specPairs),
    variants: [],
    tags,
  };
}

const IMG = {
  gpu:  "https://images.unsplash.com/photo-1591799264318-7e6ef8ddb7ea?w=600&q=80",
  gpu2: "https://images.unsplash.com/photo-1587202372634-32705e3bf49c?w=600&q=80",
  gpu3: "https://images.unsplash.com/photo-1587202372775-e229f172b9d7?w=600&q=80",
  gpu4: "https://images.unsplash.com/photo-1600003014755-ba31aa59c4b6?w=600&q=80",
  cpu:  "https://images.unsplash.com/photo-1555680202-c86f0e12f086?w=600&q=80",
  mb:   "https://images.unsplash.com/photo-1518770660439-4636190af475?w=600&q=80",
  mb2:  "https://images.unsplash.com/photo-1563203369-26f2e4a5ccf7?w=600&q=80",
  ram:  "https://images.unsplash.com/photo-1562976540-1502c2145186?w=600&q=80",
  ram2: "https://images.unsplash.com/photo-1541029071515-84cc54f84dc5?w=600&q=80",
  ssd:  "https://images.unsplash.com/photo-1628527304948-06157ee3c8a6?w=600&q=80",
  ssd2: "https://images.unsplash.com/photo-1597848212624-a19eb35e2651?w=600&q=80",
  psu:  "https://images.unsplash.com/photo-1550751827-4bd374c3f58b?w=600&q=80",
  case: "https://images.unsplash.com/photo-1587202372583-49330a15584d?w=600&q=80",
  cool: "https://images.unsplash.com/photo-1616763355548-1b606f439f86?w=600&q=80",
  mon:  "https://images.unsplash.com/photo-1527443224154-c4a573d5e6d0?w=600&q=80",
  kb:   "https://images.unsplash.com/photo-1541140532154-b024d705b90a?w=600&q=80",
  mouse:"https://images.unsplash.com/photo-1527814050087-3793815479db?w=600&q=80",
  net:  "https://images.unsplash.com/photo-1558494949-ef010cbdcc31?w=600&q=80",
  head: "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=600&q=80",
  cam:  "https://images.unsplash.com/photo-1582487519573-b891b7f8e27a?w=600&q=80",
  misc: "https://images.unsplash.com/photo-1518770660439-4636190af475?w=600&q=80",
};

const TITAN_CATALOG: LocalProduct[] = [
  /* ─── GPUs (1-16) ─────────────────────────────────────────────────────── */
  make(1,  "AXIOM RTX 5090 TITAN X",       "Graphics Cards","gpus",  274998.90, 3,  "Flagship Ada Lovelace Next successor. Absolute maximum performance.",   [["VRAM","24GB GDDR7"],["Memory Bus","384-bit"],["Boost Clock","3.2 GHz"],["Interface","PCIe 5.0"],["TDP","600W"]],                    IMG.gpu,  "FLAGSHIP"),
  make(2,  "AXIOM RTX 5080 PHANTOM",       "Graphics Cards","gpus",  120998.90, 15, "Ultra-tier card for 4K120fps gaming with full DLSS 4.0 support.",       [["VRAM","16GB GDDR7"],["Memory Bus","256-bit"],["Boost Clock","2.9 GHz"],["Interface","PCIe 5.0"],["TDP","360W"]],                    IMG.gpu2, "NEW"),
  make(3,  "AXIOM RX 9900 XTX VEGA",       "Graphics Cards","gpus",  110998.90, 8,  "RDNA 4 champion — destroys rasterization and ray-tracing benchmarks.",  [["VRAM","24GB GDDR6"],["Memory Bus","384-bit"],["Architecture","RDNA 4"],["Interface","PCIe 5.0"],["TDP","355W"]],                   IMG.gpu4, "HOT"),
  make(4,  "AXIOM RTX 4070 SUPER ELITE",   "Graphics Cards","gpus",  85998.90,  22, "Best 1440p card money can buy with DLSS 3.5 Frame Generation.",         [["VRAM","12GB GDDR6X"],["Memory Bus","192-bit"],["DLSS","3.5"],["Interface","PCIe 4.0"],["TDP","220W"]],                          IMG.gpu3, "SALE", 71000),
  make(5,  "AXIOM ARC A990 BATTLEMAGE",    "Graphics Cards","gpus",  45998.90,  40, "Intel's powerhouse mid-range with XeSS 2.0 and AV1 HW encode.",         [["VRAM","16GB GDDR6"],["Memory Bus","256-bit"],["Upscaling","XeSS 2.0"],["Interface","PCIe 4.0"],["TDP","200W"]],                   IMG.gpu2, "SALE", 37000),
  make(6,  "AXIOM RTX 5070 Ti SPECTER",    "Graphics Cards","gpus",  98000,     11, "Near-flagship performance at a competitive price point.",               [["VRAM","12GB GDDR7"],["Memory Bus","192-bit"],["Boost Clock","2.7 GHz"],["Interface","PCIe 5.0"],["TDP","285W"]],                    IMG.gpu,  null),
  make(7,  "AXIOM RTX 5060 REAPER",        "Graphics Cards","gpus",  58000,     28, "Mid-range powerhouse: 1440p max settings, 1080p 240fps.",               [["VRAM","8GB GDDR7"],["Memory Bus","128-bit"],["Boost Clock","2.5 GHz"],["Interface","PCIe 5.0"],["TDP","180W"]],                    IMG.gpu3, null),
  make(8,  "AXIOM RX 9800 XT CRIMSON",     "Graphics Cards","gpus",  75000,     19, "Team Red flagship mid-card with RDNA 4 efficiency gains.",              [["VRAM","16GB GDDR6"],["Memory Bus","256-bit"],["Architecture","RDNA 4"],["Interface","PCIe 5.0"],["TDP","250W"]],                   IMG.gpu4, "HOT"),
  make(9,  "AXIOM RTX 4090 SUPERNOVA",     "Graphics Cards","gpus",  185000,    5,  "Previous-gen king — still unmatched for compute and 8K gaming.",        [["VRAM","24GB GDDR6X"],["Memory Bus","384-bit"],["DLSS","3.5"],["Interface","PCIe 4.0"],["TDP","450W"]],                          IMG.gpu,  "SALE", 165000),
  make(10, "AXIOM RTX 4060 Ti BOLT",       "Graphics Cards","gpus",  42000,     60, "Sweet-spot 1080p card. Efficient, fast, feature-complete.",              [["VRAM","8GB GDDR6"],["Memory Bus","128-bit"],["DLSS","3.0"],["Interface","PCIe 4.0"],["TDP","160W"]],                          IMG.gpu3, null),
  make(11, "AXIOM RX 7900 XTX INFERNO",    "Graphics Cards","gpus",  95000,     7,  "RDNA 3 titan — exceptional 4K rasterization performance.",              [["VRAM","24GB GDDR6"],["Memory Bus","384-bit"],["Architecture","RDNA 3"],["Interface","PCIe 4.0"],["TDP","355W"]],                   IMG.gpu4, null),
  make(12, "AXIOM RTX 3080 LEGACY",        "Graphics Cards","gpus",  35000,     30, "Proven 4K card from prior generation, great value today.",              [["VRAM","10GB GDDR6X"],["Memory Bus","320-bit"],["DLSS","2.0"],["Interface","PCIe 4.0"],["TDP","320W"]],                          IMG.gpu2, "SALE", 28000),
  make(13, "AXIOM GTX 1660 SUPER ENTRY",   "Graphics Cards","gpus",  18000,     80, "Entry-level gaming card for 1080p@60fps on a budget.",                  [["VRAM","6GB GDDR6"],["Memory Bus","192-bit"],["Boost Clock","1.9 GHz"],["Interface","PCIe 3.0"],["TDP","125W"]],                    IMG.gpu3, "BUDGET"),
  make(14, "AXIOM RTX 4070 GHOST",         "Graphics Cards","gpus",  65000,     15, "Stealth-cooled 4070 variant with whisper-quiet 0dB idle mode.",         [["VRAM","12GB GDDR6X"],["Memory Bus","192-bit"],["DLSS","3.5"],["Interface","PCIe 4.0"],["TDP","200W"]],                          IMG.gpu,  null),
  make(15, "AXIOM RX 6750 XT EMBER",       "Graphics Cards","gpus",  40000,     35, "Value RDNA 2 card — excellent 1440p performance per dollar.",           [["VRAM","12GB GDDR6"],["Memory Bus","192-bit"],["Architecture","RDNA 2"],["Interface","PCIe 4.0"],["TDP","250W"]],                   IMG.gpu4, "SALE", 31000),
  make(16, "AXIOM RTX 5050 STRIX",         "Graphics Cards","gpus",  32000,     50, "Entry next-gen: PCIe 5.0 + GDDR7 at a wallet-friendly price.",          [["VRAM","8GB GDDR7"],["Memory Bus","128-bit"],["Boost Clock","2.3 GHz"],["Interface","PCIe 5.0"],["TDP","130W"]],                    IMG.gpu2, "NEW"),

  /* ─── CPUs (17-28) ────────────────────────────────────────────────────── */
  make(17, "AXIOM CORE i9-15900K",         "Processors",    "cpus",  72998.90,  10, "Intel's flagship desktop CPU — 24 cores and 6.2GHz boost.",            [["Cores","24 (8P+16E)"],["Threads","32"],["Boost Clock","6.2 GHz"],["Socket","LGA 1851"],["TDP","125W"]],                         IMG.cpu,  "FLAGSHIP"),
  make(18, "AXIOM RYZEN 9 9950X",          "Processors",    "cpus",  74998.90,  5,  "AMD's 16-core Zen 5 beast — leadership workstation performance.",       [["Cores","16"],["Threads","32"],["Boost Clock","5.8 GHz"],["Socket","AM5"],["Architecture","Zen 5"]],                            IMG.cpu,  "NEW"),
  make(19, "AXIOM CORE i7-14700K",         "Processors",    "cpus",  48998.90,  25, "20-core hybrid powerhouse for gaming and heavy multitasking.",           [["Cores","20 (8P+12E)"],["Threads","28"],["Boost Clock","5.6 GHz"],["Socket","LGA 1700"],["TDP","125W"]],                         IMG.cpu,  null),
  make(20, "AXIOM RYZEN 7 7800X3D",        "Processors",    "cpus",  45998.90,  4,  "96MB L3 3D V-Cache — the undisputed king of gaming CPUs.",              [["Cores","8"],["Threads","16"],["Boost Clock","5.0 GHz"],["Socket","AM5"],["L3 Cache","96MB 3D V-Cache"]],                        IMG.cpu,  "HOT"),
  make(21, "AXIOM CORE i5-13600K",         "Processors",    "cpus",  32998.90,  50, "Best mid-range gaming CPU — crushes games at any resolution.",           [["Cores","14 (6P+8E)"],["Threads","20"],["Boost Clock","5.1 GHz"],["Socket","LGA 1700"],["TDP","125W"]],                         IMG.cpu,  "SALE", 26500),
  make(22, "AXIOM RYZEN 5 7600X",          "Processors",    "cpus",  22000,     70, "6-core AM5 entry point — outstanding gaming value.",                    [["Cores","6"],["Threads","12"],["Boost Clock","5.3 GHz"],["Socket","AM5"],["TDP","105W"]],                                       IMG.cpu,  "BUDGET"),
  make(23, "AXIOM CORE i9-14900K",         "Processors",    "cpus",  68000,     8,  "24-core Raptor Lake Refresh with monstrous boost speeds.",              [["Cores","24 (8P+16E)"],["Threads","32"],["Boost Clock","6.0 GHz"],["Socket","LGA 1700"],["TDP","125W"]],                         IMG.cpu,  "SALE", 56000),
  make(24, "AXIOM RYZEN 9 7950X3D",        "Processors",    "cpus",  85000,     3,  "Dual-CCD 3D V-Cache — content creation and gaming in one.",            [["Cores","16"],["Threads","32"],["Boost Clock","5.7 GHz"],["Socket","AM5"],["L3 Cache","128MB 3D V-Cache"]],                       IMG.cpu,  "FLAGSHIP"),
  make(25, "AXIOM CORE i5-14600K",         "Processors",    "cpus",  30000,     40, "14-core hybrid for enthusiast gaming and light streaming.",             [["Cores","14 (6P+8E)"],["Threads","20"],["Boost Clock","5.3 GHz"],["Socket","LGA 1700"],["TDP","125W"]],                         IMG.cpu,  null),
  make(26, "AXIOM RYZEN 7 9700X",          "Processors",    "cpus",  42000,     18, "8-core Zen 5 gaming chip — 5nm process, world-class IPC.",              [["Cores","8"],["Threads","16"],["Boost Clock","5.5 GHz"],["Socket","AM5"],["Architecture","Zen 5"]],                            IMG.cpu,  "NEW"),
  make(27, "AXIOM CORE i7-13700K",         "Processors",    "cpus",  43000,     20, "16-core Raptor Lake — beloved for productivity + gaming balance.",      [["Cores","16 (8P+8E)"],["Threads","24"],["Boost Clock","5.4 GHz"],["Socket","LGA 1700"],["TDP","125W"]],                         IMG.cpu,  "SALE", 38000),
  make(28, "AXIOM CORE i3-14100",          "Processors",    "cpus",  12000,     120,"Quad-core entry CPU. Ideal for budget builds and office systems.",      [["Cores","4"],["Threads","8"],["Boost Clock","4.7 GHz"],["Socket","LGA 1700"],["TDP","60W"]],                                    IMG.cpu,  "BUDGET"),

  /* ─── Motherboards (29-40) ────────────────────────────────────────────── */
  make(29, "AXIOM Z890 STORM",             "Motherboards",  "motherboards", 76998.90, 12, "LGA 1851 flagship: E-ATX, Wi-Fi 7, DDR5 OC to 8200MHz.",          [["Socket","LGA 1851"],["Max RAM","192GB DDR5"],["Form Factor","E-ATX"],["Chipset","Z890"],["Wi-Fi","Wi-Fi 7"]],                  IMG.mb,   "FLAGSHIP"),
  make(30, "AXIOM X670E PRO",              "Motherboards",  "motherboards", 54998.90, 0,  "AM5 E-ATX flagship for Ryzen 7000 with PCIe 5.0 everywhere.",      [["Socket","AM5"],["Max RAM","192GB DDR5"],["Form Factor","ATX"],["Chipset","X670E"],["PCIe","5.0 x16"]],                        IMG.mb2,  null),
  make(31, "AXIOM B650 TOMAHAWK",          "Motherboards",  "motherboards", 28998.90, 30, "Mid-range AM5 ATX board with 14+2+1 power stages and EXPO support.",[["Socket","AM5"],["Max RAM","128GB DDR5"],["Form Factor","ATX"],["Chipset","B650"],["Power Phases","14+2+1"]],                  IMG.mb,   null),
  make(32, "AXIOM Z790 AORUS",             "Motherboards",  "motherboards", 42998.90, 18, "LGA 1700 premium: 4 M.2 slots, DDR5 OC and Thunderbolt 4.",        [["Socket","LGA 1700"],["Max RAM","128GB DDR5"],["Form Factor","ATX"],["Chipset","Z790"],["M.2 Slots","4"]],                   IMG.mb2,  "SALE", 34000),
  make(33, "AXIOM B760M MORTAR",           "Motherboards",  "motherboards", 21998.90, 45, "Compact LGA 1700 Micro-ATX with Wi-Fi 6E and USB4 header.",        [["Socket","LGA 1700"],["Max RAM","128GB DDR5"],["Form Factor","Micro-ATX"],["Chipset","B760"],["Wi-Fi","Wi-Fi 6E"]],            IMG.mb,   null),
  make(34, "AXIOM X870E TITANIUM",         "Motherboards",  "motherboards", 88000,    6,  "Extreme overclocking AM5 board — 24+2 phase VRM and 10G LAN.",      [["Socket","AM5"],["Max RAM","256GB DDR5"],["Form Factor","E-ATX"],["Chipset","X870E"],["LAN","10G Ethernet"]],                 IMG.mb2,  "NEW"),
  make(35, "AXIOM Z890 MATX MINI",         "Motherboards",  "motherboards", 35000,    20, "Compact LGA 1851 board for small form-factor builds.",              [["Socket","LGA 1851"],["Max RAM","128GB DDR5"],["Form Factor","Micro-ATX"],["Chipset","Z890"],["Wi-Fi","Wi-Fi 6E"]],             IMG.mb,   null),
  make(36, "AXIOM B850 CARBON",            "Motherboards",  "motherboards", 32000,    22, "Feature-rich AM5 ATX board with PCIe 5.0 M.2 and ARGB headers.",   [["Socket","AM5"],["Max RAM","128GB DDR5"],["Form Factor","ATX"],["Chipset","B850"],["PCIe","5.0 x16"]],                        IMG.mb2,  null),
  make(37, "AXIOM Z790 PHANTOM",           "Motherboards",  "motherboards", 48000,    14, "LGA 1700 top-tier with DDR5 6800MHz OC, Thunderbolt 4, USB4.",      [["Socket","LGA 1700"],["Max RAM","192GB DDR5"],["Form Factor","ATX"],["Chipset","Z790"],["Thunderbolt","4"]],                  IMG.mb,   "SALE", 38500),
  make(38, "AXIOM A620 BUDGET",            "Motherboards",  "motherboards", 14000,    60, "Entry AM5 board — Ryzen 7000 support at minimum cost.",             [["Socket","AM5"],["Max RAM","64GB DDR5"],["Form Factor","Micro-ATX"],["Chipset","A620"],["PCIe","4.0 x16"]],                     IMG.mb2,  "BUDGET"),
  make(39, "AXIOM H610 ENTRY",             "Motherboards",  "motherboards", 9000,     90, "No-frills LGA 1700 Mini-ITX for office and HTPC builds.",           [["Socket","LGA 1700"],["Max RAM","64GB DDR4"],["Form Factor","Micro-ATX"],["Chipset","H610"],["PCIe","4.0 x16"]],             IMG.mb,   "BUDGET"),
  make(40, "AXIOM B660M STEALTH",          "Motherboards",  "motherboards", 17000,    35, "DDR4 B660M for budget LGA 1700 builds with Wi-Fi 6.",               [["Socket","LGA 1700"],["Max RAM","64GB DDR4"],["Form Factor","Micro-ATX"],["Chipset","B660"],["Wi-Fi","Wi-Fi 6"]],             IMG.mb2,  null),

  /* ─── Memory (41-50) ─────────────────────────────────────────────────── */
  make(41, "AXIOM DDR5-8000 HYPERION 64GB","Memory",        "memory", 43998.90, 6,  "Extreme DDR5 kit — 8000MHz CL38 with stacked ARGB heatspreader.",      [["Capacity","64GB (2×32GB)"],["Speed","8000 MHz"],["CAS Latency","CL38"],["Type","DDR5"],["Profile","RGB XMP 3.0"]],           IMG.ram,  "FLAGSHIP"),
  make(42, "AXIOM DDR5-6000 TRIDENT 32GB","Memory",         "memory", 18998.90, 35, "AMD EXPO and Intel XMP 3.0 ready at 6000MHz — the sweet spot.",         [["Capacity","32GB (2×16GB)"],["Speed","6000 MHz"],["CAS Latency","CL30"],["Type","DDR5"],["Profile","AMD EXPO"]],             IMG.ram2, "SALE", 14500),
  make(43, "AXIOM DDR5-6400 DOMINATOR 32GB","Memory",       "memory", 21998.90, 20, "Corsair-tier performance with Intel XMP 3.0 and RGBflex.",              [["Capacity","32GB (2×16GB)"],["Speed","6400 MHz"],["CAS Latency","CL32"],["Type","DDR5"],["Profile","Intel XMP 3.0"]],         IMG.ram,  null),
  make(44, "AXIOM DDR4-3600 VENGEANCE 32GB","Memory",       "memory", 9998.90,  60, "Low-profile DDR4 for tight cases — optimized for AMD Ryzen.",           [["Capacity","32GB (2×16GB)"],["Speed","3600 MHz"],["CAS Latency","CL18"],["Type","DDR4"],["Profile","AMD OC"]],               IMG.ram2, "SALE", 7500),
  make(45, "AXIOM DDR4-3200 FURY 16GB",   "Memory",         "memory", 5998.90,  100,"Stealth black DDR4 kit — budget workhorse with solid timings.",         [["Capacity","16GB (2×8GB)"],["Speed","3200 MHz"],["CAS Latency","CL16"],["Type","DDR4"],["Heatspreader","Stealth Black"]],       IMG.ram,  "BUDGET"),
  make(46, "AXIOM DDR5-7200 VENOM 64GB",  "Memory",         "memory", 52000,    8,  "64GB high-speed kit for workstations and content creators.",            [["Capacity","64GB (2×32GB)"],["Speed","7200 MHz"],["CAS Latency","CL34"],["Type","DDR5"],["Profile","Intel XMP 3.0 + EXPO"]],   IMG.ram2, null),
  make(47, "AXIOM DDR5-6400 PHANTOM 16GB","Memory",         "memory", 12000,    40, "White-edition DDR5 for clean build aesthetics. 6400MHz CL32.",          [["Capacity","16GB (2×8GB)"],["Speed","6400 MHz"],["CAS Latency","CL32"],["Type","DDR5"],["Color","Arctic White"]],             IMG.ram,  null),
  make(48, "AXIOM DDR4-3200 BUDGET 8GB",  "Memory",         "memory", 3000,     200,"Single stick DDR4 — upgrade or replace with zero fuss.",               [["Capacity","8GB (1×8GB)"],["Speed","3200 MHz"],["CAS Latency","CL22"],["Type","DDR4"],["Heatspreader","None"]],                 IMG.ram2, "BUDGET"),
  make(49, "AXIOM DDR5-5600 BASE 16GB",   "Memory",         "memory", 8000,     80, "Entry DDR5 kit — pairs perfectly with budget AM5 or LGA 1700.",         [["Capacity","16GB (2×8GB)"],["Speed","5600 MHz"],["CAS Latency","CL28"],["Type","DDR5"],["Profile","JEDEC"]],                  IMG.ram,  null),
  make(50, "AXIOM DDR5-9000 APEX 96GB",   "Memory",         "memory", 120000,   2,  "Extreme-tier 96GB kit — for creators who refuse to compromise.",        [["Capacity","96GB (2×48GB)"],["Speed","9000 MHz"],["CAS Latency","CL40"],["Type","DDR5"],["Profile","Ultra XMP 3.0"]],          IMG.ram2, "FLAGSHIP"),

  /* ─── Storage (51-62) ────────────────────────────────────────────────── */
  make(51, "AXIOM GEN5 NVMe 4TB PRO",     "Storage",        "storage", 45998.90, 8,  "PCIe 5.0 NVMe SSD — 12,000 MB/s read, built for future OS drives.",    [["Capacity","4TB"],["Interface","PCIe 5.0 x4"],["Read Speed","12,000 MB/s"],["Write Speed","11,000 MB/s"],["Form Factor","M.2 2280"]], IMG.ssd, "FLAGSHIP"),
  make(52, "AXIOM GEN4 NVMe 2TB BLACK",   "Storage",        "storage", 18998.90, 40, "Mainstream PCIe 4.0 powerhouse — fast, reliable, competitively priced.",[["Capacity","2TB"],["Interface","PCIe 4.0 x4"],["Read Speed","7,300 MB/s"],["Write Speed","6,800 MB/s"],["Form Factor","M.2 2280"]], IMG.ssd2,"SALE", 14500),
  make(53, "AXIOM GEN4 NVMe 1TB PLUS",    "Storage",        "storage", 10998.90, 75, "Solid 1TB PCIe 4.0 for OS + games. 6600 MB/s read.",                   [["Capacity","1TB"],["Interface","PCIe 4.0 x4"],["Read Speed","6,600 MB/s"],["Write Speed","5,000 MB/s"],["Form Factor","M.2 2280"]], IMG.ssd, null),
  make(54, "AXIOM SATA 2TB EVO",          "Storage",        "storage", 12998.90, 30, "2TB SATA SSD — great secondary storage or NAS upgrade.",                [["Capacity","2TB"],["Interface","SATA III"],["Read Speed","560 MB/s"],["Write Speed","530 MB/s"],["Form Factor","2.5 Inch"]],       IMG.ssd2,null),
  make(55, "AXIOM GEN3 NVMe 1TB BASIC",   "Storage",        "storage", 6998.90,  120,"Budget PCIe 3.0 NVMe — fast enough for Windows + daily gaming.",       [["Capacity","1TB"],["Interface","PCIe 3.0 x4"],["Read Speed","3,500 MB/s"],["Write Speed","3,000 MB/s"],["Form Factor","M.2 2280"]], IMG.ssd, "BUDGET"),
  make(56, "AXIOM GEN5 NVMe 8TB TITAN",   "Storage",        "storage", 95000,    3,  "8TB PCIe 5.0 beast — maximum capacity meets maximum speed.",            [["Capacity","8TB"],["Interface","PCIe 5.0 x4"],["Read Speed","14,000 MB/s"],["Write Speed","12,000 MB/s"],["Form Factor","M.2 2280"]],IMG.ssd2,"FLAGSHIP"),
  make(57, "AXIOM GEN5 NVMe 2TB ULTRA",   "Storage",        "storage", 32000,    15, "2TB PCIe 5.0 — blazing fast boot drive and game library.",              [["Capacity","2TB"],["Interface","PCIe 5.0 x4"],["Read Speed","12,500 MB/s"],["Write Speed","11,500 MB/s"],["Form Factor","M.2 2280"]],IMG.ssd, "NEW"),
  make(58, "AXIOM GEN4 NVMe 4TB EXTENDED","Storage",        "storage", 36000,    12, "4TB PCIe 4.0 — loads an entire game library instantly.",               [["Capacity","4TB"],["Interface","PCIe 4.0 x4"],["Read Speed","7,100 MB/s"],["Write Speed","6,500 MB/s"],["Form Factor","M.2 2280"]], IMG.ssd2,"SALE", 27500),
  make(59, "AXIOM GEN3 NVMe 512GB ENTRY", "Storage",        "storage", 4000,     200,"Smallest capacity, biggest value for budget first builds.",             [["Capacity","512GB"],["Interface","PCIe 3.0 x4"],["Read Speed","3,400 MB/s"],["Write Speed","2,800 MB/s"],["Form Factor","M.2 2280"]],IMG.ssd, "BUDGET"),
  make(60, "AXIOM SATA SSD 4TB MAX",      "Storage",        "storage", 18000,    25, "Massive SATA storage — ideal for media libraries and backups.",          [["Capacity","4TB"],["Interface","SATA III"],["Read Speed","550 MB/s"],["Write Speed","520 MB/s"],["Form Factor","2.5 Inch"]],       IMG.ssd2,null),
  make(61, "AXIOM PORTABLE SSD 2TB",      "Storage",        "storage", 22000,    18, "USB 3.2 Gen2 portable drive — 2000 MB/s in your pocket.",               [["Capacity","2TB"],["Interface","USB 3.2 Gen2"],["Read Speed","2,000 MB/s"],["Write Speed","2,000 MB/s"],["Form Factor","Portable"]],  IMG.ssd, null),
  make(62, "AXIOM HDD 8TB ARCHIVE",       "Storage",        "storage", 9000,     40, "High-capacity spinning archive drive — reliable long-term storage.",    [["Capacity","8TB"],["Interface","SATA 7200 RPM"],["Read Speed","220 MB/s"],["Write Speed","190 MB/s"],["Form Factor","3.5 Inch"]],    IMG.ssd2,"BUDGET"),

  /* ─── PSUs (63-72) ───────────────────────────────────────────────────── */
  make(63, "AXIOM 1200W PLATINUM ATX 3.0","Power Supplies", "psus",  28998.90, 15, "Platinum-rated 1200W with PCIe 5.0 connectors and full modularity.",     [["Wattage","1200W"],["Efficiency","80+ Platinum"],["Modularity","Fully Modular"],["Standard","ATX 3.0"],["Fan","135mm FDB"]],      IMG.psu, null),
  make(64, "AXIOM 1000W GOLD MODULAR",    "Power Supplies", "psus",  19998.90, 25, "Gold 1000W — reliable workhorse for high-end builds.",                   [["Wattage","1000W"],["Efficiency","80+ Gold"],["Modularity","Fully Modular"],["Standard","ATX 3.0"],["Fan","135mm FDB"]],         IMG.psu, "SALE", 15500),
  make(65, "AXIOM 850W GOLD MODULAR",     "Power Supplies", "psus",  14998.90, 45, "Compact 850W Gold — ideal for mid-range RTX 4070/4080 builds.",          [["Wattage","850W"],["Efficiency","80+ Gold"],["Modularity","Fully Modular"],["Standard","ATX 2.52"],["Fan","120mm FDB"]],        IMG.psu, "SALE", 11500),
  make(66, "AXIOM 750W BRONZE SEMI",      "Power Supplies", "psus",  9998.90,  60, "Semi-modular 750W Bronze — clean build, tight budget.",                  [["Wattage","750W"],["Efficiency","80+ Bronze"],["Modularity","Semi-Modular"],["Standard","ATX 2.52"],["Fan","120mm"]],           IMG.psu, null),
  make(67, "AXIOM 650W BRONZE",           "Power Supplies", "psus",  6998.90,  80, "Entry non-modular PSU for budget AMD / Intel builds.",                   [["Wattage","650W"],["Efficiency","80+ Bronze"],["Modularity","Non-Modular"],["Standard","ATX 2.52"],["Fan","120mm"]],            IMG.psu, "BUDGET"),
  make(68, "AXIOM 1600W TITANIUM SUPREME","Power Supplies", "psus",  65000,    4,  "Titan-class 1600W for dual-GPU and extreme overclocking rigs.",           [["Wattage","1600W"],["Efficiency","80+ Titanium"],["Modularity","Fully Modular"],["Standard","ATX 3.0"],["12V Rails","Dual"]],      IMG.psu, "FLAGSHIP"),
  make(69, "AXIOM 1000W TITANIUM ELITE",  "Power Supplies", "psus",  38000,    10, "Zero-RPM 1000W Titanium — silent at load, lethal at max power.",         [["Wattage","1000W"],["Efficiency","80+ Titanium"],["Modularity","Fully Modular"],["Standard","ATX 3.0"],["Idle Mode","Zero RPM"]],  IMG.psu, "NEW"),
  make(70, "AXIOM 550W GOLD BUDGET",      "Power Supplies", "psus",  8000,     65, "550W Gold semi-mod for entry-level AMD Ryzen 5 / Core i5 systems.",      [["Wattage","550W"],["Efficiency","80+ Gold"],["Modularity","Semi-Modular"],["Standard","ATX 2.52"],["Fan","120cm"]],             IMG.psu, null),
  make(71, "AXIOM 450W BRONZE BASIC",     "Power Supplies", "psus",  5000,     90, "Non-modular 450W Bronze for slim and micro systems.",                    [["Wattage","450W"],["Efficiency","80+ Bronze"],["Modularity","Non-Modular"],["Standard","ATX 2.52"],["Fan","80mm"]],             IMG.psu, "BUDGET"),
  make(72, "AXIOM 1200W GOLD PHANTOM",    "Power Supplies", "psus",  24000,    18, "Silent 1200W Gold with 135mm fan and full ATX 3.0 compliance.",          [["Wattage","1200W"],["Efficiency","80+ Gold"],["Modularity","Fully Modular"],["Standard","ATX 3.0"],["Fan","135mm Silent"]],       IMG.psu, null),

  /* ─── Monitors (73-84) ───────────────────────────────────────────────── */
  make(73, "AXIOM OLED 32\" 4K 240Hz TITAN", "Monitors",   "monitors", 95000,  5,  "32\" 4K OLED at 240Hz — zero burn-in risk, infinite contrast.",         [["Resolution","3840×2160 (4K)"],["Panel","OLED"],["Refresh Rate","240Hz"],["Response Time","0.03ms"],["HDR","HDR True Black"]],    IMG.mon, "FLAGSHIP"),
  make(74, "AXIOM IPS 27\" 4K 144Hz NEXUS",  "Monitors",   "monitors", 55000,  14, "27\" 4K IPS with DisplayPort 2.1 for native 4K144Hz bandwidth.",         [["Resolution","3840×2160 (4K)"],["Panel","IPS"],["Refresh Rate","144Hz"],["Response Time","1ms GTG"],["Port","DP 2.1"]],          IMG.mon, "SALE", 43000),
  make(75, "AXIOM VA 32\" 4K 60Hz VISION",   "Monitors",   "monitors", 38000,  20, "32\" VA with HDR1000 and deep blacks — perfect for cinematic content.",  [["Resolution","3840×2160 (4K)"],["Panel","VA"],["Refresh Rate","60Hz"],["Response Time","4ms GTG"],["HDR","HDR 1000"]],            IMG.mon, null),
  make(76, "AXIOM IPS 27\" 1440p 165Hz PRO", "Monitors",   "monitors", 32000,  28, "1440p 165Hz IPS — the definitive gaming and productivity combo.",        [["Resolution","2560×1440 (QHD)"],["Panel","IPS"],["Refresh Rate","165Hz"],["Response Time","1ms GTG"],["Sync","FreeSync + G-Sync"]], IMG.mon, "SALE", 25000),
  make(77, "AXIOM IPS 24\" 1080p 240Hz ESPORTS","Monitors","monitors", 22000,  35, "Esports-grade 240Hz for CS2, Valorant and competitive shooters.",        [["Resolution","1920×1080 (FHD)"],["Panel","IPS"],["Refresh Rate","240Hz"],["Response Time","0.5ms GTG"],["Sync","G-Sync Compatible"]],IMG.mon, "SALE", 17500),
  make(78, "AXIOM OLED 27\" 1440p 360Hz APEX","Monitors",  "monitors", 120000, 3,  "360Hz 1440p OLED — the pinnacle of competitive gaming displays.",        [["Resolution","2560×1440 (QHD)"],["Panel","OLED"],["Refresh Rate","360Hz"],["Response Time","0.01ms"],["Sync","G-Sync Ultimate"]],   IMG.mon, "FLAGSHIP"),
  make(79, "AXIOM MINI-LED 32\" 4K 165Hz",   "Monitors",   "monitors", 75000,  8,  "Mini-LED backlight: HDR2000 with 2000 local dimming zones.",             [["Resolution","3840×2160 (4K)"],["Panel","Mini-LED IPS"],["Refresh Rate","165Hz"],["Response Time","1ms GTG"],["HDR","HDR 2000"]],   IMG.mon, "NEW"),
  make(80, "AXIOM IPS 34\" UW 165Hz ULTRA",  "Monitors",   "monitors", 65000,  10, "34\" ultrawide curved — cinematic gaming and immersive workflow.",       [["Resolution","3440×1440 (UW-QHD)"],["Panel","IPS"],["Refresh Rate","165Hz"],["Response Time","1ms GTG"],["Curvature","1800R"]],     IMG.mon, null),
  make(81, "AXIOM VA 24\" 1080p 75Hz ENTRY", "Monitors",   "monitors", 12000,  60, "Budget 24\" for office and casual gaming — solid VA blacks.",            [["Resolution","1920×1080 (FHD)"],["Panel","VA"],["Refresh Rate","75Hz"],["Response Time","5ms GTG"],["Sync","FreeSync"]],            IMG.mon, "BUDGET"),
  make(82, "AXIOM IPS 28\" 4K 60Hz STUDIO",  "Monitors",   "monitors", 48000,  12, "Color-accurate 4K for photo editing and professional creative work.",    [["Resolution","3840×2160 (4K)"],["Panel","IPS"],["Refresh Rate","60Hz"],["Response Time","5ms GTG"],["Color","sRGB 99%"]],           IMG.mon, null),
  make(83, "AXIOM OLED 42\" 4K 120Hz CINEMA","Monitors",   "monitors", 145000, 2,  "42\" 4K OLED TV-monitor hybrid — HDR3000 and Dolby Vision gaming.",      [["Resolution","3840×2160 (4K)"],["Panel","OLED"],["Refresh Rate","120Hz"],["Response Time","0.1ms"],["HDR","HDR 3000 Dolby Vision"]], IMG.mon, "FLAGSHIP"),
  make(84, "AXIOM IPS 27\" 1080p 144Hz MID", "Monitors",   "monitors", 18000,  40, "Accessible 1440p-class experience at a sub-20K price.",                 [["Resolution","1920×1080 (FHD)"],["Panel","IPS"],["Refresh Rate","144Hz"],["Response Time","1ms GTG"],["Sync","AMD FreeSync"]],       IMG.mon, null),

  /* ─── Cooling (85-94) ───────────────────────────────────────────────── */
  make(85, "AXIOM AIO 360mm KRAKEN TITAN", "Cooling",      "cooling", 28000,   12, "360mm AIO with triple ARGB fans — 350W TDP for extreme OC sessions.",   [["Type","AIO Liquid Cooler"],["Radiator","360mm"],["Fans","3×120mm ARGB"],["Max TDP","350W"],["Socket","LGA 1851 / AM5 / LGA 1700"]], IMG.cool, "SALE", 22000),
  make(86, "AXIOM AIO 280mm ECLIPSE PRO",  "Cooling",      "cooling", 22000,   18, "280mm AIO with dual 140mm fans — excellent thermal density.",            [["Type","AIO Liquid Cooler"],["Radiator","280mm"],["Fans","2×140mm ARGB"],["Max TDP","280W"],["Socket","LGA 1851 / AM5 / LGA 1700"]], IMG.cool, null),
  make(87, "AXIOM AIR TOWER PHANTOM",      "Cooling",      "cooling", 8500,    35, "Dual-tower air cooler with 6 heatpipes — silent and massive.",           [["Type","Air Cooler"],["Style","Dual Tower"],["Heatpipes","6"],["Max TDP","250W"],["Fan Size","2×140mm PWM"]],                       IMG.cool, null),
  make(88, "AXIOM AIR TOWER BUDGET",       "Cooling",      "cooling", 3500,    80, "Single tower budget cooler — solid for stock and mild OC.",              [["Type","Air Cooler"],["Style","Single Tower"],["Heatpipes","4"],["Max TDP","180W"],["Fan Size","120mm PWM"]],                        IMG.cool, "BUDGET"),
  make(89, "AXIOM AIO 240mm VORTEX",       "Cooling",      "cooling", 16000,   25, "240mm AIO — the most popular size for mid-tower builds.",                [["Type","AIO Liquid Cooler"],["Radiator","240mm"],["Fans","2×120mm ARGB"],["Max TDP","250W"],["Socket","LGA 1851 / AM5 / LGA 1700"]], IMG.cool, null),
  make(90, "AXIOM FAN 120mm AURORA ARGB",  "Cooling",      "cooling", 1500,    150,"Single 120mm ARGB case fan — daisy-chainable, high static pressure.",   [["Type","Case Fan"],["Size","120mm"],["Lighting","ARGB 5V"],["Max RPM","2000 RPM"],["Bearing","Fluid Dynamic"]],                      IMG.cool, null),
  make(91, "AXIOM FAN 140mm STORM PWM",    "Cooling",      "cooling", 2000,    120,"140mm high-airflow PWM fan with low-noise bearing.",                     [["Type","Case Fan"],["Size","140mm"],["Control","PWM 4-Pin"],["Max RPM","1800 RPM"],["Bearing","Fluid Dynamic"]],                     IMG.cool, null),
  make(92, "AXIOM AIO 420mm SUPERNOVA",    "Cooling",      "cooling", 45000,   4,  "Flagship 420mm AIO for extreme OC — handles 400W TDP effortlessly.",     [["Type","AIO Liquid Cooler"],["Radiator","420mm"],["Fans","3×140mm ARGB"],["Max TDP","400W"],["Socket","LGA 1851 / AM5"]],           IMG.cool, "FLAGSHIP"),
  make(93, "AXIOM FANPACK 3×120mm ARGB",   "Cooling",      "cooling", 4000,    60, "3-pack 120mm ARGB fans — sync via motherboard ARGB header.",             [["Type","Case Fan Set"],["Size","3×120mm"],["Lighting","ARGB 5V"],["Max RPM","2200 RPM"],["Includes","ARGB Hub"]],                  IMG.cool, null),
  make(94, "AXIOM LOW-PROFILE SLIM AIR",   "Cooling",      "cooling", 5500,    30, "Ultra-slim cooler for HTPC and ITX cases — 65W TDP, 37mm height.",       [["Type","Air Cooler"],["Style","Low Profile"],["Heatpipes","2"],["Max TDP","65W"],["Height","37mm"]],                              IMG.cool, null),

  /* ─── Cases (95-104) ────────────────────────────────────────────────── */
  make(95,  "AXIOM FULL TOWER OBSIDIAN",   "Cases",         "cases",  18000,   10, "Full tower tempered glass fortress — 8 fan mounts, E-ATX support.",     [["Form Factor","Full Tower"],["Material","Steel + Tempered Glass"],["Fan Mounts","8"],["Max GPU Length","420mm"],["Compatibility","E-ATX"]], IMG.case, "SALE", 14000),
  make(96,  "AXIOM MID TOWER PHANTOM",     "Cases",         "cases",  10000,   28, "Mesh-front mid tower with 3 pre-installed fans and clean routing.",      [["Form Factor","Mid Tower"],["Material","Steel + Mesh"],["Fan Mounts","6"],["Max GPU Length","380mm"],["Compatibility","ATX"]],         IMG.case, null),
  make(97,  "AXIOM ITX NODE PRO",          "Cases",         "cases",  14000,   15, "18L mini-ITX case with USB-C front panel and GPU riser support.",        [["Form Factor","Mini-ITX"],["Volume","18L"],["Fan Mounts","4"],["Max GPU Length","330mm"],["Front I/O","USB-C 3.2"]],                 IMG.case, null),
  make(98,  "AXIOM MID TOWER BUDGET",      "Cases",         "cases",  5000,    50, "No-frills steel mid tower — maximum compatibility, minimum cost.",       [["Form Factor","Mid Tower"],["Material","Steel"],["Fan Mounts","4"],["Max GPU Length","360mm"],["Compatibility","ATX"]],               IMG.case, "BUDGET"),
  make(99,  "AXIOM FULL TOWER APEX",       "Cases",         "cases",  32000,   6,  "Aluminum dual-chamber chassis with 10 fan slots and premium finish.",    [["Form Factor","Full Tower"],["Material","Aluminum + Tempered Glass"],["Fan Mounts","10"],["Max GPU Length","450mm"],["Compatibility","E-ATX"]], IMG.case, "FLAGSHIP"),
  make(100, "AXIOM ITX CUBE NANO",         "Cases",         "cases",  9000,    20, "12L cube ITX — vertical GPU mount and USB-C in compact form.",           [["Form Factor","Mini-ITX"],["Volume","12L"],["Fan Mounts","3"],["Max GPU Length","320mm"],["GPU Mount","Vertical PCIe 4.0"]],         IMG.case, null),
  make(101, "AXIOM MID TOWER STEALTH",     "Cases",         "cases",  7500,    30, "Windowless all-black mid tower for minimalist and office setups.",       [["Form Factor","Mid Tower"],["Material","Steel"],["Fan Mounts","5"],["Max GPU Length","360mm"],["Acoustics","Sound Dampened"]],        IMG.case, null),
  make(102, "AXIOM M-ATX COMPACT PRO",     "Cases",         "cases",  6500,    35, "Micro-ATX compact with 2 pre-installed fans and tempered glass.",        [["Form Factor","Micro-ATX Tower"],["Material","Steel + Tempered Glass"],["Fan Mounts","4"],["Max GPU Length","340mm"],["Front I/O","USB-C"]], IMG.case, null),
  make(103, "AXIOM FULL TOWER HYPER",      "Cases",         "cases",  25000,   8,  "Dual-chamber full tower — isolated PSU zone, liquid-cooling ready.",     [["Form Factor","Full Tower"],["Material","Steel + Glass"],["Fan Mounts","6"],["Max GPU Length","440mm"],["PSU Chamber","Isolated"]],   IMG.case, null),
  make(104, "AXIOM ITX SLIP ULTRA",        "Cases",         "cases",  16500,   12, "8L flat ITX with VESA mount — ideal for behind-monitor setups.",         [["Form Factor","Mini-ITX"],["Volume","8L"],["Fan Mounts","2"],["Max GPU Length","180mm"],["VESA","100×100mm Mount"]],               IMG.case, "NEW"),

  /* ─── Keyboards (105-112) ────────────────────────────────────────────── */
  make(105, "AXIOM MECH PRO TKL RED",      "Keyboards",     "peripherals", 8500,  25, "Tenkeyless mechanical with linear reds and per-key RGB.",              [["Layout","TKL (87-key)"],["Switch","Linear Red"],["Lighting","Per-Key RGB"],["Connection","USB-C"],["Hot-Swap","Yes"]],             IMG.kb, null),
  make(106, "AXIOM MECH COMPACT 65% SPEED","Keyboards",     "peripherals", 7500,  30, "Speed Silver switches for ultra-fast actuation in compact 65% layout.", [["Layout","65% (68-key)"],["Switch","Speed Silver"],["Lighting","RGB"],["Connection","USB-C"],["Hot-Swap","Yes"]],               IMG.kb, "HOT"),
  make(107, "AXIOM MECH FULL SIZE CLICKY", "Keyboards",     "peripherals", 9000,  18, "Full-size clicky blue switches — tactile and satisfying typing feel.",   [["Layout","Full Size (104-key)"],["Switch","Clicky Blue"],["Lighting","Per-Key RGB"],["Connection","USB-C"],["Hot-Swap","No"]],   IMG.kb, null),
  make(108, "AXIOM WIRELESS MECH 75%",     "Keyboards",     "peripherals", 11000, 15, "Wireless 75% with BT5.3 + 2.4G dongle and 3000mAh battery.",           [["Layout","75% (84-key)"],["Switch","Tactile Brown"],["Lighting","RGB"],["Connection","BT 5.3 + 2.4G"],["Battery","3000mAh"]],     IMG.kb, null),
  make(109, "AXIOM MEMBRANE SILENT TKL",   "Keyboards",     "peripherals", 3500,  50, "Near-silent membrane TKL with zone-RGB — great for shared spaces.",    [["Layout","TKL (87-key)"],["Switch","Membrane Quiet"],["Lighting","Zone RGB"],["Connection","USB-A"],["Noise","<30dB"]],           IMG.kb, "BUDGET"),
  make(110, "AXIOM MECH NUMPAD ADD-ON",    "Keyboards",     "peripherals", 2500,  60, "Standalone numpad with matching linear reds — pairs with any board.",   [["Layout","Numpad (21-key)"],["Switch","Linear Red"],["Lighting","RGB"],["Connection","USB-C"],["Tilt","3-stage"]],               IMG.kb, null),
  make(111, "AXIOM HALL EFFECT 60% PRO",   "Keyboards",     "peripherals", 13000, 10, "Magnetic Hall Effect switches with software-adjustable actuation point.",[["Layout","60% (61-key)"],["Switch","Hall Effect Magnetic"],["Lighting","Per-Key RGB"],["Connection","USB-C"],["Actuation","Adjustable"]], IMG.kb, "NEW"),
  make(112, "AXIOM OPTICAL MECH TKL",      "Keyboards",     "peripherals", 10500, 12, "Optical switches: zero debounce, instant registration, waterproof.",    [["Layout","TKL (87-key)"],["Switch","Optical Linear"],["Lighting","Per-Key RGB"],["Connection","USB-C"],["IP Rating","IP56"]],        IMG.kb, null),

  /* ─── Mice (113-119) ─────────────────────────────────────────────────── */
  make(113, "AXIOM GAMING MOUSE ULTRA 26K","Mice",          "peripherals", 5500,  20, "Wireless 26000 DPI with 8000Hz polling — no compromises for pros.",    [["DPI","26,000 Max"],["Buttons","8"],["Polling Rate","8000Hz"],["Connection","Wireless 2.4G"],["Weight","55g"]],                  IMG.mouse, "FLAGSHIP"),
  make(114, "AXIOM GAMING MOUSE PRO 8K",  "Mice",           "peripherals", 3500,  45, "Wired 8000 DPI gaming mouse — reliable, fast, asymmetric shape.",      [["DPI","8,000 Max"],["Buttons","6"],["Polling Rate","1000Hz"],["Connection","Wired USB"],["Weight","68g"]],                        IMG.mouse, null),
  make(115, "AXIOM ERGONOMIC MOUSE SIDE", "Mice",           "peripherals", 4200,  25, "Right-handed ergonomic with thumb buttons and Bluetooth + 2.4G.",      [["DPI","12,000 Max"],["Buttons","7"],["Polling Rate","2000Hz"],["Connection","Wireless BT + 2.4G"],["Weight","95g"]],               IMG.mouse, null),
  make(116, "AXIOM AMBIDEXTROUS MOUSE",   "Mice",           "peripherals", 2500,  60, "Symmetrical design for left and right-handed users.",                   [["DPI","6,400 Max"],["Buttons","5"],["Polling Rate","1000Hz"],["Connection","Wired USB"],["Weight","72g"]],                        IMG.mouse, "BUDGET"),
  make(117, "AXIOM TRACKBALL PRO",        "Mice",           "peripherals", 6000,  12, "Thumb trackball for precision CAD work without moving your wrist.",     [["DPI","2,400 Max"],["Buttons","7"],["Polling Rate","125Hz"],["Connection","Bluetooth"],["Scroll","Scroll Ball"]],                  IMG.mouse, null),
  make(118, "AXIOM VERTICAL ERGO PLUS",   "Mice",           "peripherals", 3800,  28, "Vertical mouse at 57° to eliminate wrist strain for all-day use.",     [["DPI","4,800 Max"],["Buttons","6"],["Polling Rate","1000Hz"],["Connection","Wireless 2.4G"],["Angle","57° Vertical"]],            IMG.mouse, null),
  make(119, "AXIOM ULTRALIGHT GAMING",    "Mice",           "peripherals", 4500,  18, "Honeycomb shell at 47g — 32000 DPI sensor with 4000Hz polling.",       [["DPI","32,000 Max"],["Buttons","5"],["Polling Rate","4000Hz"],["Connection","Wired USB-C"],["Weight","47g"]],                     IMG.mouse, "HOT"),

  /* ─── Networking (120-125) ────────────────────────────────────────────── */
  make(120, "AXIOM WIFI 7 ROUTER APEX",   "Networking",     "networking", 22000, 10, "Wi-Fi 7 BE900 tri-band with 4× 2.5G LAN and Multi-Link Operation.",    [["Standard","Wi-Fi 7 (802.11be)"],["Speed","BE19000"],["LAN Ports","4× 2.5G"],["Bands","Tri-Band 6GHz/5GHz/2.4GHz"],["CPU","Quad-Core 2.6GHz"]], IMG.net, "NEW"),
  make(121, "AXIOM WIFI 6E ROUTER PRO",   "Networking",     "networking", 14000, 18, "AXE6600 tri-band router with 6GHz band and OFDMA for low latency.",    [["Standard","Wi-Fi 6E (802.11ax)"],["Speed","AXE6600"],["LAN Ports","4× 1G"],["Bands","Tri-Band 6GHz/5GHz/2.4GHz"],["MU-MIMO","8×8"]], IMG.net, null),
  make(122, "AXIOM 10G PCIE NETWORK CARD","Networking",     "networking", 6500,  25, "10 Gigabit PCIe NIC for NAS, workstation and server-grade throughput.", [["Speed","10 Gbps"],["Interface","PCIe 3.0 x4"],["Connector","RJ-45"],["Profile","Low Profile"],["OS","Win/Linux/macOS"]],          IMG.net, null),
  make(123, "AXIOM WIFI 6 PCIE ADAPTER",  "Networking",     "networking", 3000,  40, "Dual-band Wi-Fi 6 + Bluetooth 5.2 PCIe card for desktop PCs.",         [["Standard","Wi-Fi 6 (802.11ax)"],["Interface","PCIe 3.0 x1"],["Bluetooth","5.2"],["Bands","2.4GHz + 5GHz"],["Antennas","2× External"]], IMG.net, "BUDGET"),
  make(124, "AXIOM GAMING SWITCH 8-PORT", "Networking",     "networking", 5500,  22, "Managed 8-port gigabit switch with QoS priority for gaming traffic.",   [["Ports","8× 1Gbps"],["Type","Managed"],["QoS","Priority Gaming"],["Form Factor","Desktop"],["Power","Passive Cooling"]],          IMG.net, null),
  make(125, "AXIOM WIFI 7 PCIE 6GHz",     "Networking",     "networking", 4500,  15, "Tri-band Wi-Fi 7 + BT5.4 PCIe adapter — 6GHz ready for AXE networks.",[["Standard","Wi-Fi 7 (802.11be)"],["Interface","PCIe 4.0 x1"],["Bluetooth","5.4"],["Bands","Tri-Band incl 6GHz"],["Antennas","2× MHF4"]], IMG.net, "NEW"),

  /* ─── Headsets (126-130) ─────────────────────────────────────────────── */
  make(126, "AXIOM SURROUND 7.1 PRO",     "Headsets",       "peripherals", 9500,  18, "7.1 virtual surround headset with retractable noise-canceling mic.",   [["Driver Size","50mm"],["Surround","7.1 Virtual"],["Connection","USB-C"],["Microphone","Retractable Cardioid"],["Frequency","10Hz–40kHz"]], IMG.head, null),
  make(127, "AXIOM WIRELESS HEADSET 2.4G","Headsets",        "peripherals", 12000, 12, "50-hour wireless headset with ultra-low latency 2.4GHz dongle.",      [["Driver Size","40mm"],["Connection","Wireless 2.4G + BT 5.2"],["Battery","50 Hours"],["Microphone","Flip-to-Mute"],["Frequency","20Hz–20kHz"]], IMG.head, null),
  make(128, "AXIOM STEREO GAMING HEADSET","Headsets",        "peripherals", 4500,  40, "Budget 3.5mm stereo headset — clear audio and lightweight comfort.",   [["Driver Size","40mm"],["Surround","Stereo"],["Connection","3.5mm"],["Microphone","Inline Omni"],["Weight","220g"]],                IMG.head, "BUDGET"),
  make(129, "AXIOM STUDIO MONITOR HEADSET","Headsets",       "peripherals", 7000,  15, "Flat-response studio monitor headset for mixing and streaming audio.", [["Driver Size","45mm"],["Surround","Stereo Flat"],["Connection","USB + 3.5mm"],["Microphone","Detachable"],["Impedance","64Ω"]],          IMG.head, null),
  make(130, "AXIOM TITANIUM WIRELESS XR", "Headsets",        "peripherals", 18000, 5,  "Planar magnetic drivers, 2.4G + BT5.3 — reference-grade audio.",      [["Driver Size","50mm Planar"],["Connection","Wireless 2.4G + BT 5.3"],["Battery","30 Hours"],["Microphone","Detachable Boom"],["THD","<0.1%"]], IMG.head, "FLAGSHIP"),

  /* ─── Webcams (131-135) ─────────────────────────────────────────────── */
  make(131, "AXIOM 4K WEBCAM PRO",         "Webcams",        "peripherals", 8500,  20, "4K@30fps with AI auto-framing and ring-light compensation.",            [["Resolution","4K @ 30fps"],["FOV","90°"],["Connection","USB-C"],["Focus","Continuous AF"],["Privacy","Physical Shutter"]],           IMG.cam, null),
  make(132, "AXIOM 1080p STREAMING CAM",   "Webcams",        "peripherals", 3500,  45, "1080p60 plug-and-play streaming cam — no drivers, instant quality.",   [["Resolution","1080p @ 60fps"],["FOV","78°"],["Connection","USB-A"],["Focus","Fixed"],["Compatibility","OBS / Twitch / YouTube"]],    IMG.cam, "BUDGET"),
  make(133, "AXIOM DUAL LENS PTZ PRO",     "Webcams",        "peripherals", 22000, 5,  "Motorized pan-tilt-zoom with dual lenses for studio broadcast.",        [["Resolution","4K @ 60fps"],["FOV","120° Wide"],["Connection","USB-C"],["Movement","Motorized PTZ"],["Lenses","Dual (Wide + Tele)"]],  IMG.cam, "FLAGSHIP"),
  make(134, "AXIOM 2K LIGHT-ENHANCED",     "Webcams",        "peripherals", 5500,  28, "2K AI low-light webcam — crisp image in dark streams or video calls.", [["Resolution","2K @ 30fps"],["FOV","85°"],["Connection","USB-C"],["Low-Light","AI Enhanced"],["Privacy","Slide Shutter"]],            IMG.cam, null),
  make(135, "AXIOM CAPTURE FRAME 1080p",   "Webcams",        "peripherals", 2500,  60, "Entry 1080p with privacy shutter — ideal for remote work calls.",       [["Resolution","1080p @ 30fps"],["FOV","65°"],["Connection","USB-A"],["Focus","Fixed"],["Privacy","Physical Shutter"]],               IMG.cam, "BUDGET"),

  /* ─── Capture Cards (136-138) ────────────────────────────────────────── */
  make(136, "AXIOM CAPTURE 4K60 INTERNAL","Capture Cards",  "peripherals", 12000, 8,  "Internal PCIe 4K60 capture card with HDMI 2.1 and H.265 HW encode.",   [["Max Input","4K @ 60fps"],["Interface","PCIe 3.0 x4"],["Input","HDMI 2.1"],["Encode","H.265 HW"],["Latency","< 60ms"]],           IMG.misc, null),
  make(137, "AXIOM CAPTURE 1080p USB EXT","Capture Cards",  "peripherals", 4500,  22, "Portable USB capture card — plug in and stream from any console.",      [["Max Input","1080p @ 60fps"],["Interface","USB 3.0"],["Input","HDMI"],["Compatibility","OBS / XSplit"],["Power","USB Powered"]],      IMG.misc, "BUDGET"),
  make(138, "AXIOM CAPTURE 4K30 ULTRA EXT","Capture Cards", "peripherals", 8500,  12, "External 4K30 capture box with HDR passthrough and USB-C.",             [["Max Input","4K @ 30fps"],["Interface","USB-C 3.2"],["Input","HDMI 2.0"],["Passthrough","4K HDR"],["Encode","H.264/H.265"]],         IMG.misc, null),

  /* ─── UPS (139-142) ──────────────────────────────────────────────────── */
  make(139, "AXIOM UPS 1500VA PRO",        "UPS",            "peripherals", 14000, 10, "1500VA/900W UPS with LCD display and USB-B monitoring port.",           [["Capacity","1500VA / 900W"],["Outlets","6 Protected"],["Connection","USB-B"],["Display","LCD Watt + Runtime"],["Topology","Line Interactive"]], IMG.misc, null),
  make(140, "AXIOM UPS 1000VA PURE SINE",  "UPS",            "peripherals", 9500,  15, "Pure sine wave output — safe for sensitive electronics and NAS.",       [["Capacity","1000VA / 600W"],["Outlets","8 Protected"],["Connection","USB"],["Waveform","Pure Sine"],["Battery","Hot-Swappable"]],    IMG.misc, null),
  make(141, "AXIOM UPS 2200VA TITANIUM",   "UPS",            "peripherals", 25000, 4,  "2200VA with app control and USB-C — for professional workstations.",    [["Capacity","2200VA / 1320W"],["Outlets","8 Protected"],["Connection","USB-C"],["App","Android + iOS"],["Waveform","Pure Sine"]],   IMG.misc, "FLAGSHIP"),
  make(142, "AXIOM UPS 650VA BASIC",       "UPS",            "peripherals", 4500,  30, "Entry 650VA UPS for routers, monitors and simple desktop systems.",    [["Capacity","650VA / 390W"],["Outlets","4 Protected"],["Connection","USB-B"],["Waveform","Simulated Sine"],["Runtime","~10min @ 390W"]], IMG.misc, "BUDGET"),

  /* ─── Thermal Paste (143-145) ────────────────────────────────────────── */
  make(143, "AXIOM LIQUID METAL TIM PRO",  "Thermal Compound","peripherals", 3500, 30, "73 W/mK liquid metal — maximum performance for delid or lapping.",     [["Type","Liquid Metal"],["Conductivity","73 W/mK"],["Quantity","1g"],["Use Case","CPU / GPU Delid"],["Cure Time","None"]],            IMG.misc, "HOT"),
  make(144, "AXIOM ULTRA HIGH PERF PASTE", "Thermal Compound","peripherals", 1500, 100,"Non-conductive 12.5 W/mK paste — safe, easy, professional results.",   [["Type","Thermal Paste"],["Conductivity","12.5 W/mK"],["Quantity","3g"],["Conductive","No"],["Application","Pre-Applied Applicator"]], IMG.misc, null),
  make(145, "AXIOM PHASE CHANGE PAD",      "Thermal Compound","peripherals", 2800, 40, "Reusable 100×100mm phase-change pad — melts and conforms at load.",    [["Type","Phase Change Pad"],["Conductivity","8 W/mK"],["Size","100×100mm"],["Reusable","Yes"],["Activation","45°C"]],              IMG.misc, null),

  /* ─── Fan Controllers (146-148) ──────────────────────────────────────── */
  make(146, "AXIOM FAN HUB 12-PORT ARGB",  "Fan Controllers","peripherals", 2500, 50, "12-fan ARGB hub powered by SATA — magnetic mount for easy placement.", [["Fan Ports","12×"],["ARGB","5V 3-Pin"],["Power","SATA"],["Mount","Magnetic"],["Control","Mobo ARGB Header"]],                      IMG.misc, null),
  make(147, "AXIOM COMMANDER PRO II",       "Fan Controllers","peripherals", 6000, 15, "6-channel fan controller with 2 temp sensors and LCD readout.",        [["Fan Ports","6× PWM"],["Sensors","2× Thermistor"],["Display","LCD RPM + Temp"],["USB","Internal Header"],["Control","Software"]],   IMG.misc, null),
  make(148, "AXIOM PWM REPEATER 4-PORT",   "Fan Controllers","peripherals", 1200, 80, "Passive 4-port PWM repeater — daisy chain fans off a single header.",  [["Fan Ports","4× PWM"],["ARGB","3-Pin Passthrough"],["Power","Molex or 4-Pin"],["Passive","Yes"],["Cable","300mm"]],               IMG.misc, "BUDGET"),

  /* ─── RGB Controllers (149-151) ──────────────────────────────────────── */
  make(149, "AXIOM RGB CONTROLLER PRO",    "RGB Controllers","peripherals", 2000, 35, "6-channel ARGB controller with USB header for software control.",       [["Channels","6× 5V ARGB"],["Control","Software + Physical"],["USB","2-Pin Internal Header"],["Compatibility","Universal 5V"],["Max LED","400 per channel"]], IMG.misc, null),
  make(150, "AXIOM NEON STRIP KIT 3m",     "RGB Controllers","peripherals", 1800, 60, "3-meter scissors-cuttable ARGB strip for case and desk lighting.",     [["Type","ARGB LED Strip"],["Length","3m"],["Voltage","5V 3-Pin"],["Cuttable","Every 3 LEDs"],["Adhesive","3M Double-Sided"]],          IMG.misc, null),
  make(151, "AXIOM RGB SYNC HUB ULTRA",    "RGB Controllers","peripherals", 3500, 20, "10-channel ARGB hub with remote control and motherboard sync support.", [["Channels","10× 5V ARGB"],["Control","Remote + App + Mobo Sync"],["Power","SATA"],["USB","Optional 2-Pin"],["Presets","28 Built-In"]], IMG.misc, "NEW"),
];

/**
 * ensureTitanCore
 * Call this once on app load. Seeds axiom_local_core if not already seeded.
 * Returns the full 151-item catalog.
 */
export function ensureTitanCore(): LocalProduct[] {
  try {
    const existing = localStorage.getItem(LS_CORE);
    if (existing) {
      const parsed = JSON.parse(existing) as LocalProduct[];
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // fall through to re-seed
  }
  localStorage.setItem(LS_CORE, JSON.stringify(TITAN_CATALOG));
  return TITAN_CATALOG;
}

/** Read the core from localStorage (or return in-memory catalog as fallback). */
export function readTitanCore(): LocalProduct[] {
  try {
    const raw = localStorage.getItem(LS_CORE);
    if (raw) {
      const parsed = JSON.parse(raw) as LocalProduct[];
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore
  }
  return TITAN_CATALOG;
}

/**
 * migrateSalePricesV2
 * One-time migration: backfills sale prices and badges into axiom_inventory
 * for any titan-core product that now has a salePrice but doesn't in the
 * stored inventory. Safe to call on every boot — uses a version flag so it
 * only writes once.
 */
export function migrateSalePricesV2(): void {
  const VERSION_KEY = "axiom_inventory_migrate_v2";
  try {
    if (localStorage.getItem(VERSION_KEY) === "done") return;

    const raw = localStorage.getItem("axiom_inventory");
    if (!raw) return;
    const inventory: LocalProduct[] = JSON.parse(raw);
    if (!Array.isArray(inventory) || inventory.length === 0) return;

    const saleMap = new Map<number, { salePrice: number | null; badge: string | null }>();
    TITAN_CATALOG.forEach((p) => {
      if (p.salePrice != null) saleMap.set(p.id, { salePrice: p.salePrice, badge: p.badge });
    });

    let changed = false;
    const updated = inventory.map((p) => {
      const override = saleMap.get(p.id);
      if (override && p.salePrice == null) {
        changed = true;
        return { ...p, salePrice: override.salePrice, badge: override.badge ?? p.badge };
      }
      return p;
    });

    if (changed) {
      localStorage.setItem("axiom_inventory", JSON.stringify(updated));
    }
    localStorage.setItem(VERSION_KEY, "done");
  } catch {
    // Silent — non-critical
  }
}

/** Mutate stock on a single item in axiom_local_core. */
export function mutateCoreStock(id: number, delta: number): void {
  const items = readTitanCore();
  const idx = items.findIndex((p) => p.id === id);
  if (idx === -1) return;
  items[idx] = { ...items[idx], stock: Math.max(0, items[idx].stock + delta) };
  localStorage.setItem(LS_CORE, JSON.stringify(items));
}
