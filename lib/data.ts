import initialProductsJson from "./initialProducts.json";
import { Category, Product, Order, GlobalAttribute } from "./types";

export const CATEGORIES: Category[] = [
  {
    "id": "sillas",
    "slug": "sillas",
    "name": "Sillas",
    "image": "https://rtjdydvndaqrokaaqcqh.supabase.co/storage/v1/object/public/media/catalog/selema/selema-silla-agustina-con-respaldo-tapizado-d24d236d016a2f.webp",
    "subcategories": [
      {
        "slug": "bancas-y-banquitos",
        "name": "Bancas y banquitos"
      },
      {
        "slug": "sillas-con-cojin",
        "name": "Sillas con cojín"
      },
      {
        "slug": "sillas-de-comedor",
        "name": "Sillas de comedor"
      },
      {
        "slug": "sillas-infantiles",
        "name": "Sillas infantiles"
      },
      {
        "slug": "sillas-sin-tapizar",
        "name": "Sillas sin tapizar"
      },
      {
        "slug": "sillas-tapizadas",
        "name": "Sillas tapizadas"
      }
    ]
  },
  {
    "id": "decoracion",
    "slug": "decoracion",
    "name": "Decoración",
    "image": "https://rtjdydvndaqrokaaqcqh.supabase.co/storage/v1/object/public/media/catalog/badeco/badeco-adorno-colgante-welcome-con-yute-madera-y-metal-43cba9ac340033.webp",
    "subcategories": [
      {
        "slug": "accesorios-para-mascotas",
        "name": "Accesorios para mascotas"
      },
      {
        "slug": "bazar-y-mesa",
        "name": "Bazar y mesa"
      },
      {
        "slug": "biombos",
        "name": "Biombos"
      },
      {
        "slug": "canastos-cajas-y-organizadores",
        "name": "Canastos, cajas y organizadores"
      },
      {
        "slug": "cuadros-y-portarretratos",
        "name": "Cuadros y portarretratos"
      },
      {
        "slug": "dispensers",
        "name": "Dispensers"
      },
      {
        "slug": "espejos",
        "name": "Espejos"
      },
      {
        "slug": "floreros-y-jarrones",
        "name": "Floreros y jarrones"
      },
      {
        "slug": "libros",
        "name": "Libros"
      },
      {
        "slug": "maceteros",
        "name": "Maceteros"
      },
      {
        "slug": "objetos-decorativos",
        "name": "Objetos decorativos"
      },
      {
        "slug": "paneles-decorativos",
        "name": "Paneles decorativos"
      },
      {
        "slug": "relojes",
        "name": "Relojes"
      },
      {
        "slug": "velas-y-aromas",
        "name": "Velas y aromas"
      }
    ]
  },
  {
    "id": "sillones-y-sofas",
    "slug": "sillones-y-sofas",
    "name": "Sillones y sofás",
    "image": "https://rtjdydvndaqrokaaqcqh.supabase.co/storage/v1/object/public/media/catalog/ital-design/ital-design-esquinero-waser-327e65b4cb4940.webp",
    "subcategories": [
      {
        "slug": "accesorios-para-tapizados",
        "name": "Accesorios para tapizados"
      },
      {
        "slug": "camastros",
        "name": "Camastros"
      },
      {
        "slug": "esquineros-y-modulares",
        "name": "Esquineros y modulares"
      },
      {
        "slug": "juegos-de-living",
        "name": "Juegos de living"
      },
      {
        "slug": "mecedoras",
        "name": "Mecedoras"
      },
      {
        "slug": "poltronas-y-un-cuerpo",
        "name": "Poltronas y un cuerpo"
      },
      {
        "slug": "puffs-y-otomanas",
        "name": "Puffs y otomanas"
      },
      {
        "slug": "sillones",
        "name": "Sillones"
      },
      {
        "slug": "sofas",
        "name": "Sofás"
      },
      {
        "slug": "sofas-cama-y-futones",
        "name": "Sofás cama y futones"
      }
    ]
  },
  {
    "id": "dormitorio",
    "slug": "dormitorio",
    "name": "Dormitorio",
    "image": "https://rtjdydvndaqrokaaqcqh.supabase.co/storage/v1/object/public/media/catalog/deseo/deseo-colchon-y-sommier-zurich-09aaaddb82f3fd.webp",
    "subcategories": [
      {
        "slug": "accesorios-de-cama",
        "name": "Accesorios de cama"
      },
      {
        "slug": "bases-de-sommier",
        "name": "Bases de sommier"
      },
      {
        "slug": "camas-y-cuchetas",
        "name": "Camas y cuchetas"
      },
      {
        "slug": "colchones",
        "name": "Colchones"
      },
      {
        "slug": "componentes",
        "name": "Componentes"
      },
      {
        "slug": "conjuntos-de-colchon-y-sommier",
        "name": "Conjuntos de colchón y sommier"
      },
      {
        "slug": "cunas",
        "name": "Cunas"
      },
      {
        "slug": "comodas",
        "name": "Cómodas"
      },
      {
        "slug": "comodas-y-cajoneras",
        "name": "Cómodas y cajoneras"
      },
      {
        "slug": "mesas-de-luz",
        "name": "Mesas de luz"
      },
      {
        "slug": "pies-de-cama",
        "name": "Pies de cama"
      },
      {
        "slug": "placares-y-roperos",
        "name": "Placares y roperos"
      },
      {
        "slug": "respaldos",
        "name": "Respaldos"
      },
      {
        "slug": "tocadores",
        "name": "Tocadores"
      },
      {
        "slug": "vestidores",
        "name": "Vestidores"
      }
    ]
  },
  {
    "id": "iluminacion",
    "slug": "iluminacion",
    "name": "Iluminación",
    "image": "https://rtjdydvndaqrokaaqcqh.supabase.co/storage/v1/object/public/media/catalog/badeco/badeco-lampara-pie-resina-madera-134-31-5-ab45d21bb3e848.webp",
    "subcategories": [
      {
        "slug": "accesorios-de-iluminacion",
        "name": "Accesorios de iluminación"
      },
      {
        "slug": "apliques",
        "name": "Apliques"
      },
      {
        "slug": "colgantes",
        "name": "Colgantes"
      },
      {
        "slug": "lamparas-de-escritorio",
        "name": "Lámparas de escritorio"
      },
      {
        "slug": "lamparas-de-mesa",
        "name": "Lámparas de mesa"
      },
      {
        "slug": "lamparas-de-pie",
        "name": "Lámparas de pie"
      },
      {
        "slug": "lamparas-y-pantallas",
        "name": "Lámparas y pantallas"
      },
      {
        "slug": "pantallas",
        "name": "Pantallas"
      },
      {
        "slug": "spots-y-rieles",
        "name": "Spots y rieles"
      },
      {
        "slug": "veladores",
        "name": "Veladores"
      }
    ]
  },
  {
    "id": "mesas-de-comedor",
    "slug": "mesas-de-comedor",
    "name": "Mesas de comedor",
    "image": "https://rtjdydvndaqrokaaqcqh.supabase.co/storage/v1/object/public/media/catalog/ivope/ivope-mesa-fortaleza-33b4d88565ce34.webp",
    "subcategories": [
      {
        "slug": "cuadradas",
        "name": "Cuadradas"
      },
      {
        "slug": "extensibles",
        "name": "Extensibles"
      },
      {
        "slug": "mesas-de-comedor",
        "name": "Mesas de comedor"
      },
      {
        "slug": "organicas",
        "name": "Orgánicas"
      },
      {
        "slug": "ovaladas",
        "name": "Ovaladas"
      },
      {
        "slug": "plegables",
        "name": "Plegables"
      },
      {
        "slug": "rectangulares",
        "name": "Rectangulares"
      },
      {
        "slug": "redondas",
        "name": "Redondas"
      }
    ]
  },
  {
    "id": "exterior",
    "slug": "exterior",
    "name": "Exterior",
    "image": "https://rtjdydvndaqrokaaqcqh.supabase.co/storage/v1/object/public/media/catalog/alunova/alunova-banco-nova-1ecbdfa1d7d298.webp",
    "subcategories": [
      {
        "slug": "accesorios-para-gazebos",
        "name": "Accesorios para gazebos"
      },
      {
        "slug": "alfombras-de-exterior",
        "name": "Alfombras de exterior"
      },
      {
        "slug": "bancos-de-exterior",
        "name": "Bancos de exterior"
      },
      {
        "slug": "banquetas-de-exterior",
        "name": "Banquetas de exterior"
      },
      {
        "slug": "barras-de-exterior",
        "name": "Barras de exterior"
      },
      {
        "slug": "bases-para-sombrillas",
        "name": "Bases para sombrillas"
      },
      {
        "slug": "baules-de-exterior",
        "name": "Baúles de exterior"
      },
      {
        "slug": "camastros-de-exterior",
        "name": "Camastros de exterior"
      },
      {
        "slug": "carpas",
        "name": "Carpas"
      },
      {
        "slug": "fogones",
        "name": "Fogones"
      },
      {
        "slug": "fundas-para-sombrillas",
        "name": "Fundas para sombrillas"
      },
      {
        "slug": "gazebos",
        "name": "Gazebos"
      },
      {
        "slug": "hamacas",
        "name": "Hamacas"
      },
      {
        "slug": "juegos-de-comedor-de-exterior",
        "name": "Juegos de comedor de exterior"
      },
      {
        "slug": "juegos-de-living-de-exterior",
        "name": "Juegos de living de exterior"
      },
      {
        "slug": "juegos-de-solarium",
        "name": "Juegos de solárium"
      },
      {
        "slug": "leneros",
        "name": "Leñeros"
      },
      {
        "slug": "mesas-auxiliares-de-exterior",
        "name": "Mesas auxiliares de exterior"
      },
      {
        "slug": "mesas-de-exterior",
        "name": "Mesas de exterior"
      },
      {
        "slug": "mesas-ratonas-de-exterior",
        "name": "Mesas ratonas de exterior"
      },
      {
        "slug": "pies-de-hamaca",
        "name": "Pies de hamaca"
      },
      {
        "slug": "pufs-de-exterior",
        "name": "Pufs de exterior"
      },
      {
        "slug": "reposeras",
        "name": "Reposeras"
      },
      {
        "slug": "sillas-de-exterior",
        "name": "Sillas de exterior"
      },
      {
        "slug": "sillones-y-sofas-de-exterior",
        "name": "Sillones y sofás de exterior"
      },
      {
        "slug": "sombrillas",
        "name": "Sombrillas"
      }
    ]
  },
  {
    "id": "oficina",
    "slug": "oficina",
    "name": "Oficina",
    "image": "https://rtjdydvndaqrokaaqcqh.supabase.co/storage/v1/object/public/media/catalog/baires-4/baires-4-7010-tapizada-con-brazos-88a2bfc40df11f.webp",
    "subcategories": [
      {
        "slug": "accesorios-de-escritorio",
        "name": "Accesorios de escritorio"
      },
      {
        "slug": "archiveros",
        "name": "Archiveros"
      },
      {
        "slug": "armarios-de-oficina",
        "name": "Armarios de oficina"
      },
      {
        "slug": "escritorios",
        "name": "Escritorios"
      },
      {
        "slug": "escritorios-gamer",
        "name": "Escritorios gamer"
      },
      {
        "slug": "mesas-infantiles",
        "name": "Mesas infantiles"
      },
      {
        "slug": "repuestos-de-sillas",
        "name": "Repuestos de sillas"
      },
      {
        "slug": "sillas-cajeras",
        "name": "Sillas cajeras"
      },
      {
        "slug": "sillas-de-oficina",
        "name": "Sillas de oficina"
      },
      {
        "slug": "sillas-ejecutivas",
        "name": "Sillas ejecutivas"
      },
      {
        "slug": "sillas-ergonomicas",
        "name": "Sillas ergonómicas"
      },
      {
        "slug": "sillas-fijas",
        "name": "Sillas fijas"
      },
      {
        "slug": "sillas-gamer",
        "name": "Sillas gamer"
      },
      {
        "slug": "sillas-giratorias",
        "name": "Sillas giratorias"
      },
      {
        "slug": "sillas-infantiles",
        "name": "Sillas infantiles"
      },
      {
        "slug": "sillas-operativas",
        "name": "Sillas operativas"
      },
      {
        "slug": "sillones-gerenciales",
        "name": "Sillones gerenciales"
      },
      {
        "slug": "soportes-para-notebooks",
        "name": "Soportes para notebooks"
      },
      {
        "slug": "soportes-para-tv-y-monitores",
        "name": "Soportes para TV y monitores"
      },
      {
        "slug": "taburetes-de-oficina",
        "name": "Taburetes de oficina"
      },
      {
        "slug": "tandems",
        "name": "Tándems"
      }
    ]
  },
  {
    "id": "mesas-de-living",
    "slug": "mesas-de-living",
    "name": "Mesas de living",
    "image": "https://rtjdydvndaqrokaaqcqh.supabase.co/storage/v1/object/public/media/catalog/baires-4/baires-4-mesa-de-apoyo-blanca-tamburato-para-oficina-moderna-54ee09999de188.webp",
    "subcategories": [
      {
        "slug": "mesas-auxiliares-y-de-arrime",
        "name": "Mesas auxiliares y de arrime"
      },
      {
        "slug": "mesas-ratonas",
        "name": "Mesas ratonas"
      },
      {
        "slug": "sets-de-mesas",
        "name": "Sets de mesas"
      }
    ]
  },
  {
    "id": "alfombras-y-textiles",
    "slug": "alfombras-y-textiles",
    "name": "Alfombras y textiles",
    "image": "https://rtjdydvndaqrokaaqcqh.supabase.co/storage/v1/object/public/media/catalog/alelu-design/alelu-design-almohadones-305c4628b330b0.webp",
    "subcategories": [
      {
        "slug": "alfombras",
        "name": "Alfombras"
      },
      {
        "slug": "almohadones",
        "name": "Almohadones"
      },
      {
        "slug": "caminos-de-mesa",
        "name": "Caminos de mesa"
      },
      {
        "slug": "tapices",
        "name": "Tapices"
      }
    ]
  },
  {
    "id": "banquetas",
    "slug": "banquetas",
    "name": "Banquetas",
    "image": "https://rtjdydvndaqrokaaqcqh.supabase.co/storage/v1/object/public/media/catalog/baires-4/baires-4-banqueta-milo-3e1133a7126017.webp",
    "subcategories": [
      {
        "slug": "banquetas-con-respaldo",
        "name": "Banquetas con respaldo"
      },
      {
        "slug": "banquetas-de-barra",
        "name": "Banquetas de barra"
      },
      {
        "slug": "banquetas-de-exterior",
        "name": "Banquetas de exterior"
      },
      {
        "slug": "banquetas-regulables",
        "name": "Banquetas regulables"
      },
      {
        "slug": "banquetas-sin-respaldo",
        "name": "Banquetas sin respaldo"
      }
    ]
  },
  {
    "id": "cocina",
    "slug": "cocina",
    "name": "Cocina",
    "image": "https://rtjdydvndaqrokaaqcqh.supabase.co/storage/v1/object/public/media/catalog/delos/delos-alacena-1-puerta-con-estante-interno-2ff67465886757.webp",
    "subcategories": [
      {
        "slug": "alacenas",
        "name": "Alacenas"
      },
      {
        "slug": "bajo-mesadas",
        "name": "Bajo mesadas"
      },
      {
        "slug": "cajoneras-de-cocina",
        "name": "Cajoneras de cocina"
      },
      {
        "slug": "despenseros",
        "name": "Despenseros"
      },
      {
        "slug": "fruteros",
        "name": "Fruteros"
      },
      {
        "slug": "islas-de-cocina",
        "name": "Islas de cocina"
      },
      {
        "slug": "juegos-de-cocina",
        "name": "Juegos de cocina"
      },
      {
        "slug": "mesadas",
        "name": "Mesadas"
      },
      {
        "slug": "muebles-auxiliares-de-cocina",
        "name": "Muebles auxiliares de cocina"
      },
      {
        "slug": "muebles-para-microondas",
        "name": "Muebles para microondas"
      }
    ]
  },
  {
    "id": "muebles-de-guardado",
    "slug": "muebles-de-guardado",
    "name": "Muebles de guardado",
    "image": "https://rtjdydvndaqrokaaqcqh.supabase.co/storage/v1/object/public/media/catalog/baires-4/baires-4-bahiut-vajillero-2-puertas-2-cajones-1-50-cm-living-6b5317f6ed6e16.webp",
    "subcategories": [
      {
        "slug": "aparadores-y-bahiuts",
        "name": "Aparadores y bahiuts"
      },
      {
        "slug": "armarios-multiuso",
        "name": "Armarios multiuso"
      },
      {
        "slug": "baules",
        "name": "Baúles"
      },
      {
        "slug": "carros-y-carritos",
        "name": "Carros y carritos"
      },
      {
        "slug": "gaveteros",
        "name": "Gaveteros"
      },
      {
        "slug": "joyeros",
        "name": "Joyeros"
      },
      {
        "slug": "jugueteros",
        "name": "Jugueteros"
      },
      {
        "slug": "modulos-de-guardado",
        "name": "Módulos de guardado"
      },
      {
        "slug": "organizadores",
        "name": "Organizadores"
      },
      {
        "slug": "torres-y-columnas-de-guardado",
        "name": "Torres y columnas de guardado"
      },
      {
        "slug": "vajilleros-y-cristaleros",
        "name": "Vajilleros y cristaleros"
      },
      {
        "slug": "zapateros-y-botineros",
        "name": "Zapateros y botineros"
      }
    ]
  },
  {
    "id": "muebles-de-tv",
    "slug": "muebles-de-tv",
    "name": "Muebles de TV",
    "image": "https://rtjdydvndaqrokaaqcqh.supabase.co/storage/v1/object/public/media/catalog/baires-4/baires-4-rack-de-tv-frank-escandinavo-con-estantes-ddc96c3b0e6776.webp",
    "subcategories": [
      {
        "slug": "paneles-de-tv",
        "name": "Paneles de TV"
      },
      {
        "slug": "racks",
        "name": "Racks"
      },
      {
        "slug": "racks-flotantes",
        "name": "Racks flotantes"
      }
    ]
  },
  {
    "id": "estanterias-y-bibliotecas",
    "slug": "estanterias-y-bibliotecas",
    "name": "Estanterías y bibliotecas",
    "image": "https://rtjdydvndaqrokaaqcqh.supabase.co/storage/v1/object/public/media/catalog/badeco/badeco-repisa-de-rattan-y-madera-set-x-2-0e5654dd547829.webp",
    "subcategories": [
      {
        "slug": "bibliotecas",
        "name": "Bibliotecas"
      },
      {
        "slug": "estanterias",
        "name": "Estanterías"
      },
      {
        "slug": "estantes-y-repisas",
        "name": "Estantes y repisas"
      },
      {
        "slug": "modulos-de-estanteria",
        "name": "Módulos de estantería"
      },
      {
        "slug": "torres-y-columnas",
        "name": "Torres y columnas"
      }
    ]
  },
  {
    "id": "juegos-de-comedor",
    "slug": "juegos-de-comedor",
    "name": "Juegos de comedor",
    "image": "https://rtjdydvndaqrokaaqcqh.supabase.co/storage/v1/object/public/media/catalog/decototale/decototale-juego-de-comedor-bistro-marble-con-cuatro-sillas-but-80fa1d893b4b75.webp",
    "subcategories": [
      {
        "slug": "mesa-y-bancos",
        "name": "Mesa y bancos"
      },
      {
        "slug": "mesa-y-sillas",
        "name": "Mesa y sillas"
      }
    ]
  },
  {
    "id": "bano",
    "slug": "bano",
    "name": "Baño",
    "image": "https://rtjdydvndaqrokaaqcqh.supabase.co/storage/v1/object/public/media/catalog/baires-4/baires-4-estante-sobre-inodoro-3-estantes-82fca1ffab9812.webp",
    "subcategories": [
      {
        "slug": "estantes-para-bano",
        "name": "Estantes para baño"
      },
      {
        "slug": "organizadores-de-bano",
        "name": "Organizadores de baño"
      },
      {
        "slug": "vanitory-y-muebles-de-bano",
        "name": "Vanitory y muebles de baño"
      }
    ]
  },
  {
    "id": "recibidores",
    "slug": "recibidores",
    "name": "Recibidores",
    "image": "https://rtjdydvndaqrokaaqcqh.supabase.co/storage/v1/object/public/media/catalog/baires-4/baires-4-aparador-creta-angosto-para-entrada-pasillo-living-ec31d3f262b911.webp",
    "subcategories": [
      {
        "slug": "consolas-de-entrada",
        "name": "Consolas de entrada"
      },
      {
        "slug": "recibidores-con-perchero",
        "name": "Recibidores con perchero"
      }
    ]
  },
  {
    "id": "bases-y-tapas-de-mesa",
    "slug": "bases-y-tapas-de-mesa",
    "name": "Bases y tapas de mesa",
    "image": "https://rtjdydvndaqrokaaqcqh.supabase.co/storage/v1/object/public/media/catalog/delos/delos-base-de-mesa-alteia-318e70c8464168.webp",
    "subcategories": [
      {
        "slug": "bases-de-mesa",
        "name": "Bases de mesa"
      },
      {
        "slug": "tapas-de-mesa",
        "name": "Tapas de mesa"
      }
    ]
  },
  {
    "id": "barras",
    "slug": "barras",
    "name": "Barras",
    "image": "https://rtjdydvndaqrokaaqcqh.supabase.co/storage/v1/object/public/media/catalog/delos/delos-barra-de-cocina-tipo-desayunador-cea3ea55bfe959.webp",
    "subcategories": [
      {
        "slug": "barras-mostrador",
        "name": "Barras mostrador"
      },
      {
        "slug": "barras-tipo-isla",
        "name": "Barras tipo isla"
      },
      {
        "slug": "barras-y-desayunadores",
        "name": "Barras y desayunadores"
      },
      {
        "slug": "bases-de-barra",
        "name": "Bases de barra"
      },
      {
        "slug": "juegos-de-barra-y-banquetas",
        "name": "Juegos de barra y banquetas"
      }
    ]
  },
  {
    "id": "percheros",
    "slug": "percheros",
    "name": "Percheros",
    "image": "https://rtjdydvndaqrokaaqcqh.supabase.co/storage/v1/object/public/media/catalog/badeco/badeco-perchero-love-metalico-con-botones-de-madera-a67bd2fa949eac.webp",
    "subcategories": [
      {
        "slug": "percheros-de-pared",
        "name": "Percheros de pared"
      },
      {
        "slug": "percheros-de-pie",
        "name": "Percheros de pie"
      },
      {
        "slug": "percheros-recibidores",
        "name": "Percheros recibidores"
      }
    ]
  },
  {
    "id": "lavadero",
    "slug": "lavadero",
    "name": "Lavadero",
    "image": "https://rtjdydvndaqrokaaqcqh.supabase.co/storage/v1/object/public/media/catalog/baires-4/baires-4-estante-sobre-lavarropas-de-3-estantes-583829e8c05300.webp",
    "subcategories": [
      {
        "slug": "estantes-para-lavadero",
        "name": "Estantes para lavadero"
      },
      {
        "slug": "muebles-de-lavadero",
        "name": "Muebles de lavadero"
      }
    ]
  },
  {
    "id": "vinotecas",
    "slug": "vinotecas",
    "name": "Vinotecas",
    "image": "https://rtjdydvndaqrokaaqcqh.supabase.co/storage/v1/object/public/media/catalog/baires-4/baires-4-bar-estocolmo-con-puertas-y-estantes-moderno-bf143528bd9a38.webp",
    "subcategories": [
      {
        "slug": "bodegas",
        "name": "Bodegas"
      },
      {
        "slug": "muebles-bar",
        "name": "Muebles bar"
      },
      {
        "slug": "vinotecas-moviles",
        "name": "Vinotecas móviles"
      }
    ]
  }
];

export const INITIAL_ATTRIBUTES: GlobalAttribute[] = [
  {
    id: "attr_madera",
    name: "Madera",
    slug: "madera",
    terms: [
      { id: "term_paraiso", name: "Paraíso Natural", slug: "paraiso-natural" },
      { id: "term_petiribi", name: "Petiribí Macizo", slug: "petiribi-macizo" },
      { id: "term_guatambu", name: "Guatambú Lustrado", slug: "guatambu-lustrado" },
      { id: "term_roble", name: "Roble Americano", slug: "roble-americano" },
    ],
  },
  {
    id: "attr_tapizado",
    name: "Tapizado",
    slug: "tapizado",
    terms: [
      { id: "term_lino_crudo", name: "Lino Crudo Antimancha", slug: "lino-crudo" },
      { id: "term_lino_gris", name: "Lino Gris Nube", slug: "lino-gris" },
      { id: "term_pana_visone", name: "Pana Visone Teflón", slug: "pana-visone" },
      { id: "term_boucle", name: "Bouclé Off-White", slug: "boucle-off-white" },
    ],
  },
  {
    id: "attr_medida",
    name: "Medida",
    slug: "medida",
    terms: [
      { id: "term_140", name: "1.40 x 0.80 m", slug: "1-40-x-0-80" },
      { id: "term_160", name: "1.60 x 0.90 m", slug: "1-60-x-0-90" },
      { id: "term_180", name: "1.80 x 0.90 m", slug: "1-80-x-0-90" },
      { id: "term_200", name: "2.00 x 1.00 m", slug: "2-00-x-1-00" },
    ],
  },
  {
    id: "attr_color",
    name: "Color",
    slug: "color",
    terms: [
      { id: "term_natural", name: "Natural Lustre", slug: "natural", colorHex: "#d4b886" },
      { id: "term_nogal", name: "Nogal Oscuro", slug: "nogal", colorHex: "#5c4033" },
      { id: "term_blanco", name: "Blanco Nórdico", slug: "blanco", colorHex: "#f8f9fa" },
      { id: "term_negro", name: "Negro Mate", slug: "negro", colorHex: "#1a1a1a" },
    ],
  },
];

export const INITIAL_PRODUCTS: Product[] = initialProductsJson as Product[];

export const INITIAL_ORDERS: Order[] = [];
