// Catálogo de dados: id identifica o produto, name é o nome e price é o preço em centavos (1000 = R$ 10).
// optionGroups reúne escolhas como tamanho e adicionais; cada grupo contém sua lista options.
// minSelections e maxSelections definem limites de escolhas; replacesBasePrice indica substituição do preço base.
// available indica disponibilidade e exclusive identifica uma opção exclusiva no cadastro.
// Preços de venda importados de main:database/seed.json. Valores em centavos.
// Fonte única para o futuro cardápio e para os prêmios vinculados.
export const products = [
  {
    "id": "acai-sorvete",
    "name": "Açaí com Sorvete",
    "price": 1000,
    "optionGroups": [
      {
        "id": "size",
        "name": "Tamanho",
        "minSelections": 1,
        "maxSelections": 1,
        "replacesBasePrice": true,
        "options": [
          {
            "id": "tam-200ml",
            "name": "200ml",
            "price": 600,
            "exclusive": false,
            "available": true
          },
          {
            "id": "tam-300ml",
            "name": "300ml",
            "price": 1000,
            "exclusive": false,
            "available": true
          },
          {
            "id": "tam-400ml",
            "name": "400ml",
            "price": 1200,
            "exclusive": false,
            "available": true
          },
          {
            "id": "tam-500ml",
            "name": "500ml",
            "price": 1500,
            "exclusive": false,
            "available": true
          },
          {
            "id": "tam-700ml",
            "name": "700ml",
            "price": 1800,
            "exclusive": false,
            "available": true
          },
          {
            "id": "tam-1l",
            "name": "1 Litro",
            "price": 2300,
            "exclusive": false,
            "available": true
          }
        ]
      },
      {
        "id": "extras",
        "name": "Opcionais",
        "minSelections": 0,
        "maxSelections": 3,
        "options": [
          {
            "id": "op-acai-puro",
            "name": "Açaí Puro (sem complemento)",
            "price": 0,
            "exclusive": true,
            "available": true
          },
          {
            "id": "op-amendoim",
            "name": "Amendoim",
            "price": 0,
            "exclusive": false,
            "available": true
          },
          {
            "id": "op-granola",
            "name": "Granola",
            "price": 0,
            "exclusive": false,
            "available": true
          },
          {
            "id": "op-gran-colorido",
            "name": "Granulado Colorido",
            "price": 0,
            "exclusive": false,
            "available": true
          },
          {
            "id": "op-gran-preto",
            "name": "Granulado Preto",
            "price": 0,
            "exclusive": false,
            "available": true
          },
          {
            "id": "op-jujuba",
            "name": "Jujuba",
            "price": 0,
            "exclusive": false,
            "available": true
          },
          {
            "id": "op-pacoca",
            "name": "Paçoca",
            "price": 0,
            "exclusive": false,
            "available": true
          },
          {
            "id": "op-sucrilhos",
            "name": "Sucrilhos",
            "price": 0,
            "exclusive": false,
            "available": true
          },
          {
            "id": "op-leite-po",
            "name": "Leite em Pó",
            "price": 0,
            "exclusive": false,
            "available": true
          }
        ]
      },
      {
        "id": "toppings",
        "name": "Coberturas",
        "minSelections": 0,
        "maxSelections": 2,
        "options": [
          {
            "id": "cob-sem",
            "name": "Sem Cobertura",
            "price": 0,
            "exclusive": true,
            "available": true
          },
          {
            "id": "cob-brigadeiro",
            "name": "Brigadeiro",
            "price": 0,
            "exclusive": false,
            "available": true
          },
          {
            "id": "cob-caramelo",
            "name": "Caramelo",
            "price": 0,
            "exclusive": false,
            "available": true
          },
          {
            "id": "cob-chiclete",
            "name": "Chiclete",
            "price": 0,
            "exclusive": false,
            "available": true
          },
          {
            "id": "cob-chocolate",
            "name": "Chocolate",
            "price": 0,
            "exclusive": false,
            "available": true
          },
          {
            "id": "cob-chocomenta",
            "name": "Chocomenta",
            "price": 0,
            "exclusive": false,
            "available": true
          },
          {
            "id": "cob-graviola",
            "name": "Graviola",
            "price": 0,
            "exclusive": false,
            "available": true
          },
          {
            "id": "cob-leite-cond",
            "name": "Leite Condensado",
            "price": 0,
            "exclusive": false,
            "available": true
          },
          {
            "id": "cob-mel",
            "name": "Mel",
            "price": 0,
            "exclusive": false,
            "available": true
          },
          {
            "id": "cob-menta",
            "name": "Menta",
            "price": 0,
            "exclusive": false,
            "available": true
          },
          {
            "id": "cob-morango",
            "name": "Morango",
            "price": 0,
            "exclusive": false,
            "available": true
          },
          {
            "id": "cob-uva",
            "name": "Uva",
            "price": 0,
            "exclusive": false,
            "available": true
          }
        ]
      },
      {
        "id": "ice-cream",
        "name": "Sorvete",
        "minSelections": 0,
        "maxSelections": 1,
        "options": [
          {
            "id": "sor-baunilha",
            "name": "Baunilha",
            "price": 0,
            "exclusive": false,
            "available": true
          },
          {
            "id": "sor-chocolate",
            "name": "Chocolate",
            "price": 0,
            "exclusive": false,
            "available": true
          },
          {
            "id": "sor-choc-branco",
            "name": "Chocolate Branco",
            "price": 0,
            "exclusive": false,
            "available": true
          },
          {
            "id": "sor-ninho",
            "name": "Ninho",
            "price": 0,
            "exclusive": false,
            "available": true
          },
          {
            "id": "sor-oreo",
            "name": "Óreo",
            "price": 0,
            "exclusive": false,
            "available": true
          }
        ]
      }
    ]
  },
  {
    "id": "so-sorvete",
    "name": "Só Sorvete",
    "price": 1000,
    "optionGroups": [
      {
        "id": "size",
        "name": "Tamanho",
        "minSelections": 1,
        "maxSelections": 1,
        "replacesBasePrice": true,
        "options": [
          {
            "id": "tam-200ml",
            "name": "200ml",
            "price": 600,
            "exclusive": false,
            "available": true
          },
          {
            "id": "tam-300ml",
            "name": "300ml",
            "price": 1000,
            "exclusive": false,
            "available": true
          },
          {
            "id": "tam-400ml",
            "name": "400ml",
            "price": 1200,
            "exclusive": false,
            "available": true
          },
          {
            "id": "tam-500ml",
            "name": "500ml",
            "price": 1500,
            "exclusive": false,
            "available": true
          },
          {
            "id": "tam-700ml",
            "name": "700ml",
            "price": 1800,
            "exclusive": false,
            "available": true
          },
          {
            "id": "tam-1l",
            "name": "1 Litro",
            "price": 2300,
            "exclusive": false,
            "available": true
          }
        ]
      },
      {
        "id": "extras",
        "name": "Opcionais",
        "minSelections": 0,
        "maxSelections": 3,
        "options": [
          {
            "id": "op-acai-puro",
            "name": "Açaí Puro (sem complemento)",
            "price": 0,
            "exclusive": true,
            "available": true
          },
          {
            "id": "op-amendoim",
            "name": "Amendoim",
            "price": 0,
            "exclusive": false,
            "available": true
          },
          {
            "id": "op-granola",
            "name": "Granola",
            "price": 0,
            "exclusive": false,
            "available": true
          },
          {
            "id": "op-gran-colorido",
            "name": "Granulado Colorido",
            "price": 0,
            "exclusive": false,
            "available": true
          },
          {
            "id": "op-gran-preto",
            "name": "Granulado Preto",
            "price": 0,
            "exclusive": false,
            "available": true
          },
          {
            "id": "op-jujuba",
            "name": "Jujuba",
            "price": 0,
            "exclusive": false,
            "available": true
          },
          {
            "id": "op-pacoca",
            "name": "Paçoca",
            "price": 0,
            "exclusive": false,
            "available": true
          },
          {
            "id": "op-sucrilhos",
            "name": "Sucrilhos",
            "price": 0,
            "exclusive": false,
            "available": true
          },
          {
            "id": "op-leite-po",
            "name": "Leite em Pó",
            "price": 0,
            "exclusive": false,
            "available": true
          }
        ]
      },
      {
        "id": "toppings",
        "name": "Coberturas",
        "minSelections": 0,
        "maxSelections": 2,
        "options": [
          {
            "id": "cob-sem",
            "name": "Sem Cobertura",
            "price": 0,
            "exclusive": true,
            "available": true
          },
          {
            "id": "cob-brigadeiro",
            "name": "Brigadeiro",
            "price": 0,
            "exclusive": false,
            "available": true
          },
          {
            "id": "cob-caramelo",
            "name": "Caramelo",
            "price": 0,
            "exclusive": false,
            "available": true
          },
          {
            "id": "cob-chiclete",
            "name": "Chiclete",
            "price": 0,
            "exclusive": false,
            "available": true
          },
          {
            "id": "cob-chocolate",
            "name": "Chocolate",
            "price": 0,
            "exclusive": false,
            "available": true
          },
          {
            "id": "cob-chocomenta",
            "name": "Chocomenta",
            "price": 0,
            "exclusive": false,
            "available": true
          },
          {
            "id": "cob-graviola",
            "name": "Graviola",
            "price": 0,
            "exclusive": false,
            "available": true
          },
          {
            "id": "cob-leite-cond",
            "name": "Leite Condensado",
            "price": 0,
            "exclusive": false,
            "available": true
          },
          {
            "id": "cob-mel",
            "name": "Mel",
            "price": 0,
            "exclusive": false,
            "available": true
          },
          {
            "id": "cob-menta",
            "name": "Menta",
            "price": 0,
            "exclusive": false,
            "available": true
          },
          {
            "id": "cob-morango",
            "name": "Morango",
            "price": 0,
            "exclusive": false,
            "available": true
          },
          {
            "id": "cob-uva",
            "name": "Uva",
            "price": 0,
            "exclusive": false,
            "available": true
          }
        ]
      },
      {
        "id": "ice-cream",
        "name": "Sorvete",
        "minSelections": 0,
        "maxSelections": 2,
        "options": [
          {
            "id": "sor-baunilha",
            "name": "Baunilha",
            "price": 0,
            "exclusive": false,
            "available": true
          },
          {
            "id": "sor-chocolate",
            "name": "Chocolate",
            "price": 0,
            "exclusive": false,
            "available": true
          },
          {
            "id": "sor-choc-branco",
            "name": "Chocolate Branco",
            "price": 0,
            "exclusive": false,
            "available": true
          },
          {
            "id": "sor-ninho",
            "name": "Ninho",
            "price": 0,
            "exclusive": false,
            "available": true
          },
          {
            "id": "sor-oreo",
            "name": "Óreo",
            "price": 0,
            "exclusive": false,
            "available": true
          }
        ]
      }
    ]
  },
  {
    "id": "acai",
    "name": "Açaí",
    "price": 600,
    "optionGroups": [
      {
        "id": "size",
        "name": "Tamanho",
        "minSelections": 1,
        "maxSelections": 1,
        "replacesBasePrice": true,
        "options": [
          {
            "id": "tam-200ml",
            "name": "200ml",
            "price": 600,
            "exclusive": false,
            "available": true
          },
          {
            "id": "tam-300ml",
            "name": "300ml",
            "price": 1000,
            "exclusive": false,
            "available": true
          },
          {
            "id": "tam-400ml",
            "name": "400ml",
            "price": 1200,
            "exclusive": false,
            "available": true
          },
          {
            "id": "tam-500ml",
            "name": "500ml",
            "price": 1500,
            "exclusive": false,
            "available": true
          },
          {
            "id": "tam-700ml",
            "name": "700ml",
            "price": 1800,
            "exclusive": false,
            "available": true
          },
          {
            "id": "tam-1l",
            "name": "1 Litro",
            "price": 2300,
            "exclusive": false,
            "available": true
          }
        ]
      },
      {
        "id": "extras",
        "name": "Opcionais",
        "minSelections": 0,
        "maxSelections": 3,
        "options": [
          {
            "id": "op-acai-puro",
            "name": "Açaí Puro (sem complemento)",
            "price": 0,
            "exclusive": true,
            "available": true
          },
          {
            "id": "op-amendoim",
            "name": "Amendoim",
            "price": 0,
            "exclusive": false,
            "available": true
          },
          {
            "id": "op-granola",
            "name": "Granola",
            "price": 0,
            "exclusive": false,
            "available": true
          },
          {
            "id": "op-gran-colorido",
            "name": "Granulado Colorido",
            "price": 0,
            "exclusive": false,
            "available": true
          },
          {
            "id": "op-gran-preto",
            "name": "Granulado Preto",
            "price": 0,
            "exclusive": false,
            "available": true
          },
          {
            "id": "op-jujuba",
            "name": "Jujuba",
            "price": 0,
            "exclusive": false,
            "available": true
          },
          {
            "id": "op-pacoca",
            "name": "Paçoca",
            "price": 0,
            "exclusive": false,
            "available": true
          },
          {
            "id": "op-sucrilhos",
            "name": "Sucrilhos",
            "price": 0,
            "exclusive": false,
            "available": true
          },
          {
            "id": "op-leite-po",
            "name": "Leite em Pó",
            "price": 0,
            "exclusive": false,
            "available": true
          }
        ]
      },
      {
        "id": "toppings",
        "name": "Coberturas",
        "minSelections": 0,
        "maxSelections": 2,
        "options": [
          {
            "id": "cob-sem",
            "name": "Sem Cobertura",
            "price": 0,
            "exclusive": true,
            "available": true
          },
          {
            "id": "cob-brigadeiro",
            "name": "Brigadeiro",
            "price": 0,
            "exclusive": false,
            "available": true
          },
          {
            "id": "cob-caramelo",
            "name": "Caramelo",
            "price": 0,
            "exclusive": false,
            "available": true
          },
          {
            "id": "cob-chiclete",
            "name": "Chiclete",
            "price": 0,
            "exclusive": false,
            "available": true
          },
          {
            "id": "cob-chocolate",
            "name": "Chocolate",
            "price": 0,
            "exclusive": false,
            "available": true
          },
          {
            "id": "cob-chocomenta",
            "name": "Chocomenta",
            "price": 0,
            "exclusive": false,
            "available": true
          },
          {
            "id": "cob-graviola",
            "name": "Graviola",
            "price": 0,
            "exclusive": false,
            "available": true
          },
          {
            "id": "cob-leite-cond",
            "name": "Leite Condensado",
            "price": 0,
            "exclusive": false,
            "available": true
          },
          {
            "id": "cob-mel",
            "name": "Mel",
            "price": 0,
            "exclusive": false,
            "available": true
          },
          {
            "id": "cob-menta",
            "name": "Menta",
            "price": 0,
            "exclusive": false,
            "available": true
          },
          {
            "id": "cob-morango",
            "name": "Morango",
            "price": 0,
            "exclusive": false,
            "available": true
          },
          {
            "id": "cob-uva",
            "name": "Uva",
            "price": 0,
            "exclusive": false,
            "available": true
          }
        ]
      }
    ]
  },
  {
    "id": "burguer-bacon-duplo-artesanal",
    "name": "Burguer Bacon Duplo Artesanal",
    "price": 3290,
    "optionGroups": []
  },
  {
    "id": "catupiry-burguer-artesanal",
    "name": "Catupiry Burguer Artesanal",
    "price": 2990,
    "optionGroups": []
  },
  {
    "id": "burguer-bacon-artesanal",
    "name": "Burguer Bacon Artesanal",
    "price": 2690,
    "optionGroups": []
  },
  {
    "id": "duplo-cheese-artesanal",
    "name": "Duplo Cheese Artesanal",
    "price": 2490,
    "optionGroups": []
  },
  {
    "id": "cheese-burguer-artesanal",
    "name": "Cheese Burguer Artesanal",
    "price": 1490,
    "optionGroups": []
  },
  {
    "id": "triplo-x",
    "name": "Triplo X",
    "price": 2790,
    "optionGroups": []
  },
  {
    "id": "duplo-burguer",
    "name": "Duplo Burguer",
    "price": 2390,
    "optionGroups": []
  },
  {
    "id": "x-tudao",
    "name": "X-Tudão",
    "price": 2390,
    "optionGroups": []
  },
  {
    "id": "duplo-picanha",
    "name": "Duplo Picanha",
    "price": 2290,
    "optionGroups": []
  },
  {
    "id": "x-tudo-picanha",
    "name": "X-Tudo Picanha",
    "price": 2290,
    "optionGroups": []
  },
  {
    "id": "bacon-picanha",
    "name": "Bacon Picanha",
    "price": 2190,
    "optionGroups": []
  },
  {
    "id": "x-tudo",
    "name": "X-Tudo",
    "price": 1890,
    "optionGroups": []
  },
  {
    "id": "egg-bacon",
    "name": "Egg Bacon",
    "price": 1790,
    "optionGroups": []
  },
  {
    "id": "burguer-picanha",
    "name": "Burguer Picanha",
    "price": 1790,
    "optionGroups": []
  },
  {
    "id": "bacon-burguer",
    "name": "Bacon Burguer",
    "price": 1690,
    "optionGroups": []
  },
  {
    "id": "calabresa-burguer",
    "name": "Calabresa Burguer",
    "price": 1690,
    "optionGroups": []
  },
  {
    "id": "x-frango",
    "name": "X-Frango",
    "price": 1690,
    "optionGroups": []
  },
  {
    "id": "egg-burguer",
    "name": "Egg Burguer",
    "price": 1390,
    "optionGroups": []
  },
  {
    "id": "x-burguer",
    "name": "X-Burguer",
    "price": 1190,
    "optionGroups": []
  },
  {
    "id": "hamburguer",
    "name": "Hamburguer",
    "price": 990,
    "optionGroups": []
  },
  {
    "id": "batata-gigante",
    "name": "Batata Gigante",
    "price": 2590,
    "optionGroups": []
  },
  {
    "id": "batata-grande",
    "name": "Batata Grande",
    "price": 1200,
    "optionGroups": []
  },
  {
    "id": "batata-pequena",
    "name": "Batata Pequena",
    "price": 1000,
    "optionGroups": []
  },
  {
    "id": "batata-premium-gigante",
    "name": "Batata Premium Gigante",
    "price": 3390,
    "optionGroups": []
  },
  {
    "id": "batata-premium-grande",
    "name": "Batata Premium Grande",
    "price": 2690,
    "optionGroups": []
  },
  {
    "id": "coca-1-5l",
    "name": "Coca Cola 1,5L",
    "price": 1500,
    "optionGroups": []
  },
  {
    "id": "coca-zero-1-5l",
    "name": "Coca Cola Zero 1,5L",
    "price": 1500,
    "optionGroups": []
  },
  {
    "id": "guarana-1-5l",
    "name": "Guaraná Antártica 1,5L",
    "price": 1500,
    "optionGroups": []
  },
  {
    "id": "mineirinho-2l",
    "name": "Mineirinho 2L",
    "price": 1500,
    "optionGroups": []
  },
  {
    "id": "coca-600ml",
    "name": "Coca Cola 600ml",
    "price": 800,
    "optionGroups": []
  },
  {
    "id": "coca-lata",
    "name": "Coca Cola Lata 350ml",
    "price": 600,
    "optionGroups": []
  },
  {
    "id": "coca-zero-lata",
    "name": "Coca Cola Zero Lata 350ml",
    "price": 600,
    "optionGroups": []
  },
  {
    "id": "guarana-lata",
    "name": "Guaraná Antártica Lata 350ml",
    "price": 600,
    "optionGroups": []
  },
  {
    "id": "guaravita",
    "name": "Guaravita Copo 290ml",
    "price": 300,
    "optionGroups": []
  },
  {
    "id": "del-valle-maracuja",
    "name": "Del Valle Maracujá Lata 335ml",
    "price": 600,
    "optionGroups": []
  },
  {
    "id": "del-valle-pessego",
    "name": "Del Valle Pêssego Lata 335ml",
    "price": 600,
    "optionGroups": []
  },
  {
    "id": "del-valle-uva",
    "name": "Del Valle Uva Lata 335ml",
    "price": 600,
    "optionGroups": []
  },
  {
    "id": "agua-1-5l",
    "name": "Água 1,5L",
    "price": 600,
    "optionGroups": []
  },
  {
    "id": "tonica-citrus",
    "name": "Água Tônica Schweppes Citrus Lata 350ml",
    "price": 600,
    "optionGroups": []
  },
  {
    "id": "tonica-antartica",
    "name": "Tônica Antártica Lata 350ml",
    "price": 600,
    "optionGroups": []
  },
  {
    "id": "agua-gas",
    "name": "Água com Gás 500ml",
    "price": 400,
    "optionGroups": []
  },
  {
    "id": "agua-500ml",
    "name": "Água 500ml",
    "price": 300,
    "optionGroups": []
  },
  {
    "id": "sorvete-chocolate",
    "name": "Sorvete Chocolate 1,8L",
    "price": 2500,
    "optionGroups": []
  },
  {
    "id": "sorvete-flocos",
    "name": "Sorvete Flocos 1,8L",
    "price": 2500,
    "optionGroups": []
  },
  {
    "id": "sorvete-milho-verde",
    "name": "Sorvete Milho Verde 1,8L",
    "price": 2500,
    "optionGroups": []
  },
  {
    "id": "sorvete-morango",
    "name": "Sorvete Morango 1,8L",
    "price": 2500,
    "optionGroups": []
  },
  {
    "id": "sorvete-napolitano",
    "name": "Sorvete Napolitano 1,8L",
    "price": 2500,
    "optionGroups": []
  },
  {
    "id": "picole-acai",
    "name": "Picolé Açaí",
    "price": 300,
    "optionGroups": []
  },
  {
    "id": "picole-amendoim",
    "name": "Picolé Amendoim",
    "price": 300,
    "optionGroups": []
  },
  {
    "id": "picole-chiclete",
    "name": "Picolé Chiclete",
    "price": 300,
    "optionGroups": []
  },
  {
    "id": "picole-chocolate",
    "name": "Picolé Chocolate",
    "price": 300,
    "optionGroups": []
  },
  {
    "id": "picole-coco",
    "name": "Picolé Côco",
    "price": 300,
    "optionGroups": []
  },
  {
    "id": "picole-graviola",
    "name": "Picolé Graviola",
    "price": 300,
    "optionGroups": []
  },
  {
    "id": "picole-leite-cond",
    "name": "Picolé Leite Condensado",
    "price": 300,
    "optionGroups": []
  },
  {
    "id": "picole-leite-ninho",
    "name": "Picolé Leite Ninho",
    "price": 300,
    "optionGroups": []
  },
  {
    "id": "picole-limao",
    "name": "Picolé Limão",
    "price": 300,
    "optionGroups": []
  },
  {
    "id": "picole-maracuja",
    "name": "Picolé Maracujá",
    "price": 300,
    "optionGroups": []
  },
  {
    "id": "picole-morango",
    "name": "Picolé Morango",
    "price": 300,
    "optionGroups": []
  },
  {
    "id": "picole-mousse-maracuja",
    "name": "Picolé Mousse de Maracujá",
    "price": 300,
    "optionGroups": []
  },
  {
    "id": "picole-pedacinho-ceu",
    "name": "Picolé Pedacinho do Céu",
    "price": 300,
    "optionGroups": []
  },
  {
    "id": "picole-tapioca-coco",
    "name": "Picolé Tapioca com Côco",
    "price": 300,
    "optionGroups": []
  },
  {
    "id": "picole-uva",
    "name": "Picolé Uva",
    "price": 300,
    "optionGroups": []
  },
  {
    "id": "kibon-magnum-menos-acucar",
    "name": "Magnum Clássico (menos açúcar)",
    "price": 2100,
    "optionGroups": []
  },
  {
    "id": "kibon-magnum-chocolate",
    "name": "Magnum Clássico Chocolate",
    "price": 2000,
    "optionGroups": []
  },
  {
    "id": "kibon-magnum-branco",
    "name": "Magnum Clássico Chocolate Branco",
    "price": 2000,
    "optionGroups": []
  },
  {
    "id": "kibon-magnum-praline",
    "name": "Magnum Praliné Avelãs Caramelizadas",
    "price": 2000,
    "optionGroups": []
  },
  {
    "id": "kibon-magnum-cookies",
    "name": "Magnum Cookies & Cream",
    "price": 2000,
    "optionGroups": []
  },
  {
    "id": "kibon-mini-chicabon",
    "name": "Bombom Mini Chicabon",
    "price": 1700,
    "optionGroups": []
  },
  {
    "id": "kibon-mini-eskibon",
    "name": "Bombom Mini Eskibon",
    "price": 1700,
    "optionGroups": []
  },
  {
    "id": "kibon-cornetto-mms",
    "name": "Picolé Kibon Cornetto M&M's",
    "price": 1600,
    "optionGroups": []
  },
  {
    "id": "kibon-brigadeiro",
    "name": "Picolé Kibon Brigadeiro",
    "price": 1200,
    "optionGroups": []
  },
  {
    "id": "kibon-tablito",
    "name": "Picolé Kibon Tablito",
    "price": 1200,
    "optionGroups": []
  },
  {
    "id": "kibon-chicabon-menos-acucar",
    "name": "Picolé Chicabon (menos açúcar)",
    "price": 1100,
    "optionGroups": []
  },
  {
    "id": "kibon-chicabon",
    "name": "Picolé Chicabon",
    "price": 1000,
    "optionGroups": []
  },
  {
    "id": "kibon-eskibon",
    "name": "Picolé Eskibon",
    "price": 1000,
    "optionGroups": []
  },
  {
    "id": "pe-de-moleque",
    "name": "Pé de Moleque",
    "price": 400,
    "optionGroups": []
  },
  {
    "id": "bala-halls-morango",
    "name": "Bala Halls Morango",
    "price": 300,
    "optionGroups": []
  },
  {
    "id": "jujuba",
    "name": "Jujuba",
    "price": 250,
    "optionGroups": []
  },
  {
    "id": "bala-unidade",
    "name": "Bala (unidade)",
    "price": 20,
    "optionGroups": []
  },
  {
    "id": "promo_1",
    "name": "20 Unidades de Picolé",
    "price": 4000,
    "optionGroups": []
  },
  {
    "id": "promo_2",
    "name": "Super Combo",
    "price": 3500,
    "optionGroups": []
  },
  {
    "id": "promo_3",
    "name": "Combo Família",
    "price": 8990,
    "optionGroups": []
  },
  {
    "id": "promo_4",
    "name": "Açaí 500ml",
    "price": 1800,
    "optionGroups": []
  },
  {
    "id": "promo_5",
    "name": "Pizza + Refrigerante 2L",
    "price": 5990,
    "optionGroups": []
  },
  {
    "id": "promo_6",
    "name": "Sanduíche Duplo",
    "price": 2990,
    "optionGroups": []
  }
];
