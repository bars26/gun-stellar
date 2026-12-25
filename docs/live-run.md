# Live testnet run

Contract `CAWUZPVHVMTYU7EB7E45KJZM7L37PRBI54DXXAUO3RXZ5GQ5S3NSY26T`, token: testnet USDC.
Organizer `GAA7F7HKXDHZGFV4LY3RM3TBRJYTW6NDSE6E3FWQWYSQE7EQPFJLTA3W`, Ayşe `GBDOHTAJPJZ7BLAHQ4BLHOCSMI7I4ULPURS25KWL3GAH5ZJZMZIZO75G`, Mehmet `GBY37VPBYA33PSNLWWIVKAK6CXUEQXFLKUYEYUBAETCU4TOSYADTW5BQ`. Run on 2026-12-25 07:18 UTC.

| Step | Transaction |
|---|---|
| Organizer creates the circle and locks 2 USDC (tiered, turn 1) | [`a7debe4fbf85…`](https://stellar.expert/explorer/testnet/tx/a7debe4fbf855a319761f23a76942a0d75426fc4eff6d8379d8d3be714f6a82b) |
| Ayşe joins, locks 1 USDC (turn 2) | [`68c46778dfc2…`](https://stellar.expert/explorer/testnet/tx/68c46778dfc2374bb6ab49764ee104b981c18f3b46250d5d687726b327b456be) |
| Mehmet joins, locks 0 USDC (turn 3); circle starts | [`d45a0b63e3fe…`](https://stellar.expert/explorer/testnet/tx/d45a0b63e3fea5465b393d9a106e757fc3aa2db275f22f6a33d5d0c15184d2d7) |
| Round 1: Ayşe pays 1 USDC | [`3df5c3dd83e7…`](https://stellar.expert/explorer/testnet/tx/3df5c3dd83e79b67c4b7c3b6fc6a1b2b68e6207642483f06bd0514081a478aaa) |
| Round 1: Mehmet pays 1 USDC | [`c1803f818901…`](https://stellar.expert/explorer/testnet/tx/c1803f81890168f8545b5792252d502782f6b8f85424da1a9ea4d36296b37561) |
| Round 1 settled: organizer's missed payment covered from collateral; of the 3 USDC pot the organizer gets 2 and 1 is locked again | [`8ef31039e566…`](https://stellar.expert/explorer/testnet/tx/8ef31039e566a55ad5ace3706e0f3917807482fe391b552beb731891546c0fb6) |
| Round 2: Mehmet pays on time | [`5750e60e2074…`](https://stellar.expert/explorer/testnet/tx/5750e60e2074ac0cfad84525de4b3679042a05ff8e6c5f43acc79e7800526290) |
| Round 2: Ayşe pays late | [`260bcb992222…`](https://stellar.expert/explorer/testnet/tx/260bcb992222673d1f304650f376b1b9860cc0df8cd6dfa72b9856e99d6edb5a) |
| Round 2 settled: covered again, 3 USDC pot to Ayşe | [`cd360eac102e…`](https://stellar.expert/explorer/testnet/tx/cd360eac102e4424d8a968245e27650f519bf97baef7f1493ab926b223df9c91) |
| Round 3: Ayşe pays 1 USDC | [`74834bee3b34…`](https://stellar.expert/explorer/testnet/tx/74834bee3b343a4ea7577835001f6e1f8beb42c931a4b59667ee8475b7127fac) |
| Round 3: Mehmet pays 1 USDC | [`09d67bc41976…`](https://stellar.expert/explorer/testnet/tx/09d67bc41976b34ee96decbd0522bdc11cf640c04370c22c84f4cda6374a3eab) |
| Round 3 settled: covered again, 3 USDC pot to Mehmet; circle completed | [`61cc76632f6e…`](https://stellar.expert/explorer/testnet/tx/61cc76632f6ec1c7823fc476941750ae200a14fb6deecf1408aab57aeb4ed4d4) |

Final state of circle 1:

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
    "created_at": 1798183129,
    "due_at": 1798183344,
    "ended_at": 1798183354,
    "history": [
        {
            "closed_at": 1798183209,
            "marks": [
                3,
                1,
                1
            ],
            "pot": "30000000",
            "recipient": "GAA7F7HKXDHZGFV4LY3RM3TBRJYTW6NDSE6E3FWQWYSQE7EQPFJLTA3W",
            "relocked": "10000000"
        },
        {
            "closed_at": 1798183284,
            "marks": [
                3,
                2,
                1
            ],
            "pot": "30000000",
            "recipient": "GBDOHTAJPJZ7BLAHQ4BLHOCSMI7I4ULPURS25KWL3GAH5ZJZMZIZO75G",
            "relocked": "0"
        },
        {
            "closed_at": 1798183354,
            "marks": [
                3,
                1,
                1
            ],
            "pot": "30000000",
            "recipient": "GBY37VPBYA33PSNLWWIVKAK6CXUEQXFLKUYEYUBAETCU4TOSYADTW5BQ",
            "relocked": "0"
        }
    ],
    "id": 1,
    "join_by": 1798183729,
    "marks": [
        0,
        0,
        0
    ],
    "members": [
        {
            "addr": "GAA7F7HKXDHZGFV4LY3RM3TBRJYTW6NDSE6E3FWQWYSQE7EQPFJLTA3W",
            "collateral": "0",
            "covered": 3,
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
    "started_at": 1798183139,
    "status": "Completed",
    "turns": [
        0,
        1,
        2
    ]
}
```
