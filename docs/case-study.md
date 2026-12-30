# Case study: a traffic decision tool where the data stops short

How this project went from a planning question to a running system, what was decided on the way, and what is still open. Türkçe özet: [aşağıda](#türkçe-özet). Method details are in the [technical report](rapor/teknik_rapor.pdf); running the system is in [operations.md](operations.md).

## The problem

To judge a closure, a signal plan or a new lane, a traffic planner needs to know how many vehicles go from where to where. On the Maslak – 15 July Bridge corridor the open data does not say. İBB publishes live **speeds** for its road segments but no vehicle counts with them, and only 23 usable counters lie on the corridor.

| Who | The question they bring | What the system gives them |
|---|---|---|
| Traffic planner | Which bottleneck first? What if the TEM closes? | Ranked bottlenecks, and a simulated comparison of responses |
| Data analyst | Which of these numbers can I trust? | A data share and a held-out error, and a list of counters to verify |
| Driver, public | What is the corridor like now? | The 3D city with İBB's congestion colours and the age of the data |

These are the users the system was designed for. **No use by an institution is on record**, and this page claims none.

## Constraints that shaped the design

| Constraint | Consequence |
|---|---|
| At free flow, a speed is compatible with any flow from zero to capacity | Speeds enter the model as one-sided bounds, never as invented counts |
| İBB does not state whether a counter covers one direction or both | A sensor audit ranks which counters to ask about; the estimate is not presented as calibrated |
| İBB's feed does not allow cross-origin requests | A server has to fetch it. GitHub's machines get no answer from İBB, so the public site has no live traffic; the proxy in [`deploy/`](../deploy) is for a server that İBB answers |
| Reviewers cannot be asked to download and build a city | The compiled city and a frozen data snapshot are in the repository; `npm run reproduce` needs no downloads |

## Decisions

| Decision | Alternative | Why | Cost |
|---|---|---|---|
| Censored (one-sided) speed observations | Convert speed to flow with the fundamental diagram | The conversion has no unique answer on the uncongested branch | Weaker information, so wider uncertainty |
| Lower bounds only on uninterrupted roads | Use them on every road | On signalled roads a low speed may be a red light: the bounds inflated demand from 88 to 117 thousand vehicles/h | Fewer usable observations |
| Validate on held-out counters only | Report the fit | The fit reaches GEH < 5 on 17 % of counters, held-out on 9 %: the fit flatters | A much worse headline number |
| Reject the neural inverse solver | Ship it as the fast path | It answered 295 thousand vehicles/h where the reference gives 62; 45 % of real speeds fall outside its training range | No instant estimate yet |
| Publish the static build and check the feed before publishing | Always publish what was downloaded | A cut-off or renamed feed would look like an empty city | The run turns red when İBB is down |

## Results

Numbers from [`expected.json`](../data/snapshot/koridor/expected.json) and the tests. `npm run reproduce` gives the corridor rows again; it was last run on 30 December 2026, with every number within tolerance.

| Measure | Result | Reading |
|---|---|---|
| İBB segments matched to the network | 95.5 % of 1,083 | Good enough to use |
| Synthetic city, uncounted links | GEH 5.6 → 2.2 with known routes, 3.8 with estimated routes | The method works when its assumptions hold |
| Real corridor, total demand | 117.9 → 63.6 thousand trips/h | The land-use prior was almost twice too high |
| Real corridor, held-out counters with GEH < 5 | **8.7 %, target 85 %** | **Not calibrated.** The total is anchored, the spread across zones is not |
| Informing drivers when the TEM closes | +735 vehicles in 20 minutes | One run, and partly an effect of more frequent re-routing |

**What it can be used for today:** seeing the corridor's congestion, ranking places to look at first, and deciding which counters to verify. **What it cannot:** sizing a signal plan or a lane from its flows.

## What would come next with an operator

1. Confirm the direction and lanes of the counters that the audit lists. It is a question only İBB can answer, and a main suspect for the held-out error.
2. Rerun the estimate with the confirmed counters. Continue only if the held-out share improves clearly.
3. Repeat the shadow simulation with several random seeds and a "re-routing only" policy, to separate the two effects.
4. Agree with one planner on one decision to support, and on the held-out error at which the tool may be used for it.

The same demand now also runs mesoscopically and microscopically on the whole corridor. Neither reproduces İBB's speeds yet ([comparison, in Turkish](../tools/sumo/README.md#mezo-ve-mikro-aynı-taleple-30-aralık-2026)).

## Not known yet

Who has used the published twin, what they decided with it, and whether İBB agrees with the counter readings. These belong here once there is evidence.

## Origin and roles

The 3D engine is derived from Yong Su's [Tokyo](https://github.com/jeantimex/tokyo) (MIT). The Istanbul data pipeline, transport model, analytics and app are by Abdurrahim Arif Aşıroğlu.

## Türkçe özet

**Sorun.** Bir kapanmanın ya da sinyal planının etkisini değerlendirmek için kaç aracın nereden nereye gittiğini bilmek gerekir. İBB'nin açık canlı verisi hız verir, araç sayısı vermez; koridorda kullanılabilir yalnızca 23 sayaç var.

**Yaklaşım.** Hız sahte sayıma çevrilmedi, tek taraflı sınır olarak kullanıldı. Her sonuç için ne kadarının veriden geldiği raporlanıyor. Doğrulama yalnızca modelin görmediği sayaçlarla yapılıyor.

**Sonuç.** Yapay şehirde sayımsız yolların hatası GEH 5,6'dan 2,2'ye iniyor. Gerçek koridorda toplam talep sayımlara oturuyor (117,9 → 63,6 bin yolculuk/saat), ancak dışarıda bırakılan sayaçların yalnızca %8,7'si hedefi tutuyor; hedef %85. Model bu haliyle öncelik sıralamak için kullanılabilir, sinyal ya da şerit boyutlandırmak için kullanılamaz.

**Sıradaki adım.** Sayaçların yönünü İBB ile doğrulamak. Kurumsal kullanım kaydı henüz yok.
