# astel 16-cell contact table (게임 그림 아님 - mannequin)

| cell | phase | feet down | lead | planted toe x (near / far, src px from the hip) | sole px above the floor (near / far) | hip h px | lean deg |
|---|---|---|---|---|---|---|---|
| G1 | contact | near | N | 89.0 / - | 0 / 2 | 194.6 | 6.3 |
| G2 | down | near | N | 70.9 / - | 0 / 3 | 191.9 | 6.0 |
| G3 | passing | near | N | 52.8 / - | 0 / 4 | 193.6 | 5.5 |
| G4 | passing | near | N | 34.8 / - | 0 / 9 | 197.7 | 5.2 |
| G5 | reach | near | N | 16.7 / - | 0 / 17 | 200.7 | 5.2 |
| G6 | reach | near | N | -1.4 / - | 0 / 22 | 202.1 | 5.3 |
| G7 | reach | near | N | -19.4 / - | 0 / 21 | 201.9 | 5.7 |
| G8 | float | none - near toe leaving the floor (toe-off) | - | - / - | 0 / 19 | 199.2 | 6.2 |
| G9 | contact | far | F | - / 89.0 | 2 / 0 | 194.6 | 6.3 |
| G10 | down | far | F | - / 70.9 | 3 / 0 | 191.9 | 5.9 |
| G11 | passing | far | F | - / 52.8 | 4 / 0 | 193.6 | 5.5 |
| G12 | passing | far | F | - / 34.8 | 9 / 0 | 197.7 | 5.2 |
| G13 | reach | far | F | - / 16.7 | 17 / 0 | 200.7 | 5.2 |
| G14 | reach | far | F | - / -1.4 | 22 / 0 | 202.1 | 5.3 |
| G15 | reach | far | F | - / -19.4 | 21 / 0 | 201.9 | 5.8 |
| G16 | float | none - far toe leaving the floor (toe-off) | - | - / - | 19 / 0 | 199.2 | 6.2 |

A planted toe moves 18.06 src px (= 2.99 game px) LEFT every cell while it is down (the engine moves the unit runStride / 8 a cell).
