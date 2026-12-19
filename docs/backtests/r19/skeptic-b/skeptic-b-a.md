(EGX30/EGX70 lists read from engine source: yes)
## A1 forced-true X-IDX (fake rising index) vs ONE
- signal bars differ vs ONE: 0; trades 4764 vs 4764, differ 0
## A2 independent regime vs indexRegime (real index)
- bars 712478, differ 0; na 165, Down 187399
## A3 perturbation of index bars dated after D
- D 2013-12-31: stock bars <= D 236327; regime differ 0; X-IDX signal differ 0
- D 2019-12-31: stock bars <= D 443921; regime differ 0; X-IDX signal differ 0
## A4 PB re-run evidence (variant PB open bars outside ONE PB open set)
- P-IDX: PB signal bars in base set 3189, NOT in ONE's PB set 144 (ONE PB opens 3921)
- X-IDX: PB signal bars in base set 3189, NOT in ONE's PB set 144 (ONE PB opens 3921)
- PT-MS4: PB signal bars in base set 3248, NOT in ONE's PB set 820 (ONE PB opens 3921)
- M-OFF: PB signal bars in base set 2169, NOT in ONE's PB set 549 (ONE PB opens 3921)
- U5: PB signal bars in base set 740, NOT in ONE's PB set 576 (ONE PB opens 3921)
## A5 X-IDX t (own code), control matching, extra seeds
- paired t net/t 0.627 (mean 0.230, sd 1.600); loss/t t 1.357; years X-IDX > ONE: 10/19
- control seeds 1-20 beat both 18/20; seeds 1-70 66/70 (94%); max per-year trade-count gap seeds 1-20 20; control n 3945..4012 vs 3883
- net/t margins over control (seeds 1-70): X-IDX 5.455 vs ctl mean 5.344 sd 0.080; loss/t -5.089 vs -5.228
