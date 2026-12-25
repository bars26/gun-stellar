# Live testnet run

Contract `CCLWBMDM4CZYR2ZOUZTJEAJICUGGUZGPDZVKFGFMWSG7PDBBVKH6XA6B`, token: testnet USDC.
Organizer `GAA7F7HKXDHZGFV4LY3RM3TBRJYTW6NDSE6E3FWQWYSQE7EQPFJLTA3W`, Ayşe `GBDOHTAJPJZ7BLAHQ4BLHOCSMI7I4ULPURS25KWL3GAH5ZJZMZIZO75G`, Mehmet `GBY37VPBYA33PSNLWWIVKAK6CXUEQXFLKUYEYUBAETCU4TOSYADTW5BQ`. Run on 2026-12-18 08:54 UTC.

| Step | Transaction |
|---|---|
| Organizer creates the circle and locks 2 USDC (tiered, turn 1) | [`c8b9e9406899…`](https://stellar.expert/explorer/testnet/tx/c8b9e94068998f145da5e4c7311ba6030bcfa7afcf1103e70cf2e6fa3de2fd7b) |
| Ayşe joins, locks 1 USDC (turn 2) | [`c693395557ee…`](https://stellar.expert/explorer/testnet/tx/c693395557ee73e62fa68446434ecde6dc9d441160bd4642c218809947450f68) |
| Mehmet joins, locks 0 USDC (turn 3); circle starts | [`ed9fb813ecfe…`](https://stellar.expert/explorer/testnet/tx/ed9fb813ecfe42b11295a90f4edaab7aaeb7d49df53108d32652b1e4f48f13c9) |
| Round 1: deployer pays 1 USDC | [`cfea6d288524…`](https://stellar.expert/explorer/testnet/tx/cfea6d288524b2e20289e1f0ff03d15b3121bcfa4bca886cd971815e2d079883) |
| Round 1: ayse pays 1 USDC | [`f8e296eb6ede…`](https://stellar.expert/explorer/testnet/tx/f8e296eb6edef706bca45e7380cd27eb69bfc64f2caa4d222d2085c3873d0ac6) |
| Round 1: mehmet pays 1 USDC | [`fe2f7df993e4…`](https://stellar.expert/explorer/testnet/tx/fe2f7df993e47e1df535952c6c832114e99a279af9158c909615c7d99ad975d2) |
| Round 1 settled: 3 USDC pot to the organizer | [`ad2d4f04ce6d…`](https://stellar.expert/explorer/testnet/tx/ad2d4f04ce6d1bf334c5b1e98311f225edf070813a90dce84825fc0584ffd2cd) |
| Round 2: Mehmet pays on time | [`c26fddf6112f…`](https://stellar.expert/explorer/testnet/tx/c26fddf6112fbb108657e0be675ca503db599f748c2ae4c05801d941aedd2120) |
| Round 2: Ayşe pays late | [`3ce0c3ac9238…`](https://stellar.expert/explorer/testnet/tx/3ce0c3ac92381f6237e6ea2959273cb25a2bdc0da097f4eb2fb87c28b575c4f7) |
| Round 2 settled: organizer's missed payment covered from collateral, 3 USDC pot to Ayşe | [`17219503c7f9…`](https://stellar.expert/explorer/testnet/tx/17219503c7f91e05331f6e4f33c22c23d55ed3fc5d6822501181141496332a20) |
| Round 3: ayse pays 1 USDC | [`f31ce752b34a…`](https://stellar.expert/explorer/testnet/tx/f31ce752b34a209f6282159a43221199efb4386356af7fb851ecfa6552cfd618) |
| Round 3: mehmet pays 1 USDC | [`2358d6add002…`](https://stellar.expert/explorer/testnet/tx/2358d6add002ef4105d2aa1a9f5af2e56b5afabef5f6f2b5f9b6ef0d939238fa) |
| Round 3 settled: covered again, 3 USDC pot to Mehmet; circle completed, collateral refunded | [`6ad289e9fdf5…`](https://stellar.expert/explorer/testnet/tx/6ad289e9fdf566949fdf34c90b06f237ba038a5484e60ce96fa095326ab8ef2d) |

Final state of circle 2:

```json
{
    "cfg": {
        "collateral": "Tiered",
        "contribution": "10000000",
        "join_window": 600,
        "local_name": "g\u00fcn",
        "members": [
            "GAA7F7HKXDHZGFV4LY3RM3TBRJYTW6NDSE6E3FWQWYSQE7EQPFJLTA3W",
            "GBDOHTAJPJZ7BLAHQ4BLHOCSMI7I4ULPURS25KWL3GAH5ZJZMZIZO75G",
            "GBY37VPBYA33PSNLWWIVKAK6CXUEQXFLKUYEYUBAETCU4TOSYADTW5BQ"
        ],
        "name": "Live run",
        "order": "Set",
        "period": 60
    },
    "created_at": 1797584055,
    "due_at": 1797584270,
    "ended_at": 1797584285,
    "history": [
        {
            "closed_at": 1797584095,
            "marks": [
                1,
                1,
                1
            ],
            "pot": "30000000",
            "recipient": "GAA7F7HKXDHZGFV4LY3RM3TBRJYTW6NDSE6E3FWQWYSQE7EQPFJLTA3W"
        },
        {
            "closed_at": 1797584210,
            "marks": [
                3,
                2,
                1
            ],
            "pot": "30000000",
            "recipient": "GBDOHTAJPJZ7BLAHQ4BLHOCSMI7I4ULPURS25KWL3GAH5ZJZMZIZO75G"
        },
        {
            "closed_at": 1797584285,
            "marks": [
                3,
                1,
                1
            ],
            "pot": "30000000",
            "recipient": "GBY37VPBYA33PSNLWWIVKAK6CXUEQXFLKUYEYUBAETCU4TOSYADTW5BQ"
        }
    ],
    "id": 2,
    "join_by": 1797584655,
    "marks": [
        0,
        0,
        0
    ],
    "members": [
        {
            "addr": "GAA7F7HKXDHZGFV4LY3RM3TBRJYTW6NDSE6E3FWQWYSQE7EQPFJLTA3W",
            "collateral": "0",
            "covered": 2,
            "defaulted": false,
            "joined": true,
            "late": 0,
            "paid_in": "30000000",
            "received": "30000000",
            "returned": "0"
        },
        {
            "addr": "GBDOHTAJPJZ7BLAHQ4BLHOCSMI7I4ULPURS25KWL3GAH5ZJZMZIZO75G",
            "collateral": "0",
            "covered": 0,
            "defaulted": false,
            "joined": true,
            "late": 1,
            "paid_in": "30000000",
            "received": "30000000",
            "returned": "10000000"
        },
        {
            "addr": "GBY37VPBYA33PSNLWWIVKAK6CXUEQXFLKUYEYUBAETCU4TOSYADTW5BQ",
            "collateral": "0",
            "covered": 0,
            "defaulted": false,
            "joined": true,
            "late": 0,
            "paid_in": "30000000",
            "received": "30000000",
            "returned": "0"
        }
    ],
    "organizer": "GAA7F7HKXDHZGFV4LY3RM3TBRJYTW6NDSE6E3FWQWYSQE7EQPFJLTA3W",
    "round": 3,
    "started_at": 1797584070,
    "status": "Completed",
    "turns": [
        0,
        1,
        2
    ]
}
```
