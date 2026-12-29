# Home

<!-- inicio.intro -->
Yarpuy is an independent observatory founded by Paul J. Corcuera to study Peru’s labor market. It uses INEI surveys and the open data release of MTPE’s electronic payroll. To learn more about Yarpuy, click [here](#about). To learn more about the data sources, click [here](#methods).

<!-- inicio.territories -->
How does my region compare with Peru?

<!-- inicio.subjects -->
Who works and under what conditions?

<!-- inicio.laborIncome -->
How much do workers earn and how do earnings vary?

<!-- inicio.formalJobs -->
How do firms shape formal private employment?

<!-- inicio.mapHint -->
Select a region to view its profile.

# National overview

<!-- home.intro -->

<!-- home.comparison -->
Year-over-year changes compare the same period one year earlier. Rate changes are in percentage points.

<!-- home.source -->
Yarpuy estimates using INEI’s EPEN and ENAHO and the {{planilla}}.

<!-- home.method -->
EPEN and ENAHO are separate surveys. We use the latest complete year and annual weights. Payroll changes compare the same month in consecutive years. Changes are point estimates and do not track individual moves.

<!-- home.reading -->

# Regional map

<!-- mapa.intro -->

<!-- mapa.coverage -->
The 24 EPEN domains follow departments of residence. Lima includes the Constitutional Province of Callao. ENAHO and payroll data report them separately. Payroll jobs are located by establishment.

<!-- mapa.reading -->

# Regional profiles

<!-- perfil.intro -->

<!-- perfil.reading -->

# Trends

<!-- tendencias.intro -->

<!-- tendencias.enaho -->
Residents aged 14+ with known activity, using annual ENAHO weights. Informality is measured within each group. Self-employed workers include employers. Urban areas correspond to strata 1–5. Interview conditions changed in 2020 and 2021. Rates support percentage points and relative changes. Changes in counts are percentages.

<!-- tendencias.epen -->
Residents aged 14 and over. Participation, employment and formal access use the working-age population. Unemployment uses the labor force. Informality is measured within each group. The self-employed include employers. Hours sum actual hours worked last week in main and secondary jobs (C318_T and C328_T). The INEI regional annex uses WHORAT. Main earnings use INGTOTP. Secondary earnings sum I345_1, I348, D347_T and D350. Only total earnings (INGTRABW) include extraordinary payments. Each mean excludes zeros and missing amounts. CPI refers to the month before interview.

Quarters use annual weights without recalibration. Person totals and firm size cuts are annual only. Changes compare the same period a year earlier. Estimates with fewer than 100 people, fewer than 30 clusters or a coefficient of variation above 15% are flagged.

<!-- tendencias.formula -->
Year-over-year changes compare the same period a year earlier. Relative change is 100 × (current level / prior level − 1). For a rate, percentage points are the difference between levels. Confidence intervals apply to individual levels.

<!-- tendencias.geography -->
EPEN combines Lima and Callao in one of 24 regional domains. ENAHO and payroll data distinguish the 24 departments and the Constitutional Province of Callao. Survey geography refers to residence.

<!-- tendencias.reading -->

# Employment and unemployment

<!-- employment.intro -->

<!-- employment.method -->
EPEN covers residents aged 14–120 with known activity status. The labor force includes employed and openly unemployed residents (ocup300 = 1 or 2). Hidden unemployment is counted as inactivity. Separate residence and sex breakdowns are available for 2025 and 2026Q2. The quarter is a standalone observation.

<!-- employment.reading -->

# Employment structure

<!-- structure.intro -->

<!-- structure.method -->
Shares of employed residents aged 14–120 (ocup300 = 1) by main job. In c310, codes 3, 6 and 7 identify paid employees, 2 own-account workers, 1 employers and 4, 5, 8, 9 and 10 unpaid dependents. The residual is zero. Residence and sex are separate breakdowns for 2025 and 2026Q2.

<!-- structure.reading -->

# Employment by industry

<!-- industry.intro -->

<!-- industry.classification -->
Industry is the economic activity of the main job’s production unit (P506R4, ISIC Rev. 4). Section A includes agriculture, livestock, hunting, forestry, fishing and aquaculture (01–03). Mining B (05–09), manufacturing C (10–33), utilities D–E (electricity, gas, water and waste management, 35–39), construction F (41–43), trade and vehicle repair G (45–47), transport and storage H (49–53) and services I–U (55–99). Occupation describes the tasks a person performs.

<!-- industry.method -->
Industry shares sum to 100 within the selection. The breakdown includes unpaid family workers and other employment. Denominators require 30 observations, 10 clusters and a Kish effective sample size of 20. Flags indicate fewer than 100 observations or 30 clusters, nonpositive variance or a CV above 15%.

<!-- industry.reading -->

# Worker profiles

<!-- workers.intro -->

<!-- workers.method -->
Shares use valid responses in each group. Married excludes cohabitation. Completed tertiary includes completed technical or university studies and postgraduate education. Special basic education is excluded from attainment shares.

<!-- workers.threshold -->
Each estimate requires at least 30 responses, 10 clusters and a Kish effective sample size of 20.

<!-- workers.panel -->
The survey follows the same people aged 14 and older in two consecutive years. The table describes them at the first interview. Stayers are in their original category at the second interview, even if they changed jobs. The two interviews cannot capture every change in between or establish the effect of a transition.

Formality refers to the main job across all types of employment. Moves between formal and informal wage jobs require wage employment in both years. Self-employment includes employers. Weekly hours cover all jobs and include zero hours.

Means and shares are weighted. A dash indicates that the group or measure falls below 100 people, 30 clusters or a Kish effective sample size of 50. Shares require at least five people on each side. The CSV includes all year pairs in the survey for the groups shown.

<!-- workers.enaho -->
ENAHO uses official person links and the longitudinal weight for each year pair. Interview months can differ. The pandemic affected fieldwork in 2020 and 2021.

<!-- workers.epen -->
EPEN links the first interview to the same month in the following year and uses the first interview’s weight. The linked sample may differ from the population as a whole.

<!-- workers.events -->
Year 0 is the second interview in the pair. On the earnings chart, the reference at year −1 is fixed at zero and has no confidence interval. Positive values mean earnings rose more or fell less for movers than for stayers. The groups remain fixed even if people change status at other dates. These comparisons alone cannot establish a causal effect of changing jobs.

Monthly earnings from the main job are expressed in December 2025 soles using the Lima CPI for the reference month. Earnings must be observed in both years of the pair. Reported zeros and losses are included.

“All pairs” aligns interviews by the year of the move within each survey. Each pair gets equal weight at years −1 and 0, preserving relative survey weights within each group. Workers count once per pair they contribute to. Fewer pairs and workers may contribute at the ends of the series because of calendar coverage and loss to follow-up.

We fit a chained difference-in-differences model using cdid in R without covariates. Pointwise 95% intervals use standard errors clustered by the initial sampling unit across years. Each group must have at least 100 observations, 30 clusters and a Kish effective sample size of 50 at each date shown. The pooled study applies these thresholds to the combined sample, which can include pairs too small to publish separately. ENAHO can link up to two more annual interviews on either side of the pair.

For “Probability of being in the starting category”, the outcome is 1 for workers in that category and 0 for any other known status. We use cdid to estimate the change in probability since −1 for movers minus the change for stayers, in percentage points (pp). Both groups start in that category at −1 and only stayers are in it at 0. This fixes the gap at 0 and −100 pp respectively, with no uncertainty at either date.

The second chart shows the weighted percentage of each group in the starting category at each interview. The chained cdid estimate combines available comparisons in the incomplete panel and can differ from the direct difference between these percentages. A worker who returns at +1 and leaves again at +2 counts as back only at +1.

The probability gap and group percentages use the same initial groups as the earnings study. Outside the initial pair, anyone with known status counts, even if earnings are missing. Unemployed workers and people outside the labor force count as outside the starting category. Missing interviews and unclassifiable responses are excluded. Sample sizes and years shown can therefore differ from the earnings study. Each additional date requires at least five observations inside and five outside the starting category in each group.

<!-- workers.reading -->

# Self-employed businesses

<!-- businesses.intro -->
How much do self-employed workers sell, how much profit does the business make and how much does the owner earn in cash? ENAHO also records how many family members help without pay.

<!-- businesses.reading -->
Sales are measured before costs. Net profit may compensate the owner’s labor and invested capital and include goods or services used by the household. Net cash earnings (P530A) exclude the value of that household use.

<!-- businesses.method -->
The sample covers the main nonfarm activity of employers and own-account workers aged 14 or older with complete ENAHO.04 records. Each observation represents an operator and their main activity. A business may have several operators. Area refers to place of residence. The annual weight is fac500a. The module lacks interviews from April through August 2020.

Sales include goods sold and services provided in the preceding month, excluding own consumption. Net profit comes from the business accounts (E25T3). Comparisons with net cash earnings from the employment module (P530A) require valid amounts for all three measures and use the same survey weight for each operator across series. Excluding missing amounts may change averages. Unpaid family workers exclude the owner. RUC indicates reported tax registration of the business. Employment formality is measured separately.

# Age profiles

<!-- ageProfiles.intro -->

<!-- ageProfiles.legend -->
Select categories in the legend. Hiding categories keeps each age group’s denominator unchanged.

<!-- ageProfiles.population -->
Unemployment and inactivity here are shares of each age group’s population. The unemployment rate uses the labor force.

<!-- ageProfiles.employed -->
Only employed categories are included. Choose Population to see unemployment and inactivity.

<!-- ageProfiles.method -->
Each point describes one age group in the same year. Respondents are not followed over time. ENAHO covers residents aged 14 or older with known labor force status. The MTPE youth definition covers ages 15–29. The comparison with people aged 30 or older excludes 14-year-olds.

Categories use main-job status. Self-employment includes employers. Other workers covers remaining jobs. Each denominator is computed before selecting categories. Estimates use annual fac500a weights and account for the survey design.

<!-- ageProfiles.reading -->

# Labor informality

<!-- informality.intro -->

<!-- informality.method -->
Both rates use all employed residents, including formal workers. The first counts informal main jobs (ocupinf = 1). The second restricts this numerator to informal jobs in the informal sector (emplpsec = 1). An informal job may be in a formal firm. The unadjusted difference includes domestic work. Quarters group interview months with unmodified annual weights. Area refers to residence. A change in the survey question limits comparable data to 2012 onward.

<!-- informality.reading -->

# Pension mandates and contributions

<!-- pensions.intro -->
Who contributes to a pension and who is required to do so? Compare two definitions for the same workers. We count workers who reported their latest contribution in the interview month or the previous month.

<!-- pensions.baseline -->
The baseline covers all formal and informal employees, regardless of firm size. The self-employed, including employers, fall outside the mandate.

<!-- pensions.fietz -->
Fietz and coauthors include all public employees. Private employees and employers fall under the mandate only in firms with more than 100 workers.

<!-- pensions.reading -->
The four situations add up to 100% within each group of classified workers. Compliance measures the share of workers under the mandate who reported a recent contribution. Switching definitions changes who enters that calculation. The share of contributors among all workers stays the same.

<!-- pensions.method -->
The baseline assumes that only employees are required to contribute (P507 codes 3, 4 and 6). The alternative applies the World Bank’s 2022 code for Peru to every year. Its 100-worker cutoff approximates whether a firm falls under a special regime. Both definitions are statistical assumptions. They cannot establish an individual’s legal obligation or verify payments in administrative records. The indicator does not measure pension affiliation or health coverage.

We include residents aged 15 to 65 who answered yes to P501, P502 or P503, excluding P203 codes 8 and 9. We use the population weight FACPOB07. P507 and P510 identify employment category and sector. Following the 2022 code, we treat 9998 in P512B as missing. We exclude employees outside the public sector with missing firm size and pension members whose last contribution date in P558B is unknown. Classification coverage gives the share of eligible workers we could classify.

The self-employed include employers. The total also includes other workers, such as unpaid family workers. Contribution dates are missing from April through August 2020, so we omit that year. An unusually high number of dates are missing in February 2021. Interpret the 2021 annual estimate with caution.

# Underemployment

<!-- underemployment.intro -->

<!-- underemployment.method -->
The labor force includes employed and unemployed people aged 14+. INEI distinguishes insufficient hours with willingness and availability to work more, and insufficient earnings relative to the reference income (IMR). These two categories sum to total underemployment.

Formality is defined for employed people only. Totals use annual EPEN survey weights. An asterisk identifies limited precision due to group size, cluster coverage or coefficient of variation.

<!-- underemployment.imr -->
Yarpuy estimates the 2025 IMR. The underemployment rates on this page retain INEI’s classification through 2024.

<!-- underemployment.reading -->

# Labor-market transitions

<!-- mobility.intro -->

<!-- mobility.profileGuide -->
Positive monthly earnings in current soles and positive hours in the main job. Figures are weighted means except for the median and percentages. Column counts are repeated where they change.

<!-- mobility.profileMethod -->
Profiles exclude exits from employment and missing classifications in either year. Each measure uses its own valid responses. Potential experience is age minus schooling minus six, floored at zero. It approximates time since leaving school.

<!-- mobility.tenure -->
ENAHO uses monthly cash pay or net self-employment income. Tenure measures reported time in the main occupation.

<!-- mobility.adjustment -->
The model fits baseline log earnings by weighted least squares using complete cases and excluding constant controls. The percentage is 100 × (exp(β) − 1) for the mover coefficient. The approximate interval uses standard errors clustered at the baseline sampling unit with a degrees-of-freedom correction. Adjustment does not remove selection on unobserved characteristics.

<!-- mobility.interval -->
The same-quarter window compares January–March with January–March of the following year, and so on, pooling all four quarters. Interviews can be 10 to 14 months apart.

<!-- mobility.population -->
Residents aged 14 or older. Each probability divides the weight reaching a destination by total weight in the origin state with a known destination. Area, sex and age are separate baseline groups. Unweighted linkage coverage also reflects sample rotation and identity checks.

<!-- mobility.epen -->
EPEN uses the first interview in the baseline year. For all three available year pairs, every same-quarter match is also a same-month match. The panel person code, sex and date of birth must agree, with an age increase of zero or one year. Conflicting identities are excluded. No longitudinal weight is available. The baseline annual weight does not adjust for attrition.

<!-- mobility.enaho -->
ENAHO uses official person links, consistent sex and an age increase of zero to two years. The same-month sample keeps twelve-month intervals. Consecutive waves also include interviews in different months and can change sample composition. Pair weights are not recalibrated for month or quarter restrictions.

<!-- mobility.coverage -->
Rows require at least 100 people, 30 survey clusters and a Kish effective sample size of 50. Destinations with one to four observations are pooled with others in the same row. The CSV includes all year pairs for the selected group and interval.

<!-- mobility.reading -->

# Real earnings

<!-- earnings.intro -->

<!-- earnings.method -->
Weighted percentiles of positive monthly labor earnings. Includes cash pay and net self-employment earnings from main and secondary jobs. The historical series for ages 25–65 counts secondary work reported directly in P514. The personal comparison also uses follow-up questions P515. Excludes zero or missing earnings and in-kind payments. In 2020 and 2021, valid secondary cash earnings from the short questionnaire (P538A_1) fill missing regular components. A single annual inflation factor applies across all locations.

<!-- earnings.main -->
Monthly cash earnings from the main job. Employee pay (P524A1) is multiplied by 260/12, 52/12, 2 or 1 according to pay frequency. Self-employment includes net earnings (P530A) of own-account workers and employers. Formality refers to the main job (ocupinf). Weighted means and medians require positive earnings. Unpaid work, zeros, losses and missing earnings are tracked separately and excluded. When P530A is blank, a combined “unknown or no profit” response cannot identify a true zero. The median is the first value reaching half the weight. Nominal earnings are deflated once using the CPI for the month before interview. Full survey years start in 2013 for the national CPI and in 2007 for Lima. Informality measurement before 2012 and fieldwork changes in 2020 and 2021 may affect comparisons.

<!-- earnings.growth -->
Peru, workers aged 25–65 with positive earnings across all jobs. P10, the median and P90 describe different parts of the distribution.

<!-- earnings.growthMethod -->
Weighted monthly cash earnings percentiles and the average of twelve month-end wage floors. Levels use December 2025 soles and annual mean CPI. Change equals 100 × (end level / base level − 1). Composition and fieldwork also changed in 2020.

<!-- earnings.reading -->

# Earnings distribution

<!-- distribution.intro -->

<!-- distribution.method -->
For formal and informal employees, choose gross pay (P524A1) or reported take-home pay after statutory deductions, taxes and other deductions (P524E1). Pay is converted to a monthly amount using the reported pay frequency. Each measure includes only positive amounts from the main job, so worker counts may differ. The share below the minimum wage is a descriptive comparison and does not measure compliance.

For own-account workers and employers, both views use net cash profit from the previous month (P530A). Sales also cover business costs. ENAHO.04 profit can include goods or services used by the household, which are deducted to calculate cash profit. The main-job distribution also includes agricultural activities.

Weighted Gaussian density reflected at zero. Bandwidth of S/ 150 or 0.15 minimum wages. Curves use the entire distribution, including the upper tail. The group flag refers to mean earnings. Changes and indices require two unflagged values.

<!-- distribution.reading -->

# My earnings in perspective

<!-- perspective.intro -->

<!-- perspective.lima -->
For this zone, compare the BCRP monthly threshold with earnings excluding irregular payments. The chart retains total earnings and the quarterly INEI benchmark.

<!-- perspective.method -->
Each decile represents roughly a tenth of the group. Each threshold is the first amount in cents reaching that share of the annual survey weight. Ties may span several thresholds. Earnings above the visible range are included. Zeros and missing amounts are excluded.

Density shows where earnings cluster. The area under the curve represents a share of the group. We use a weighted Gaussian kernel with a S/ 150 bandwidth and reflection at zero. The cumulative view connects published points. When available, the histogram uses S/ 250 bands including their upper endpoints. Your band comes from weighted deciles, without interpolation from the plot.

<!-- perspective.epen -->
This is an indicative assessment for employed people. Monthly earnings across jobs (INGTRABW) are compared with the unrounded IMR. Displayed thresholds are rounded to cents. The IMR is a statistical benchmark distinct from the legal minimum wage. Quarter and zone affect only the benchmark.

<!-- perspective.estimate -->
For 2025 Yarpuy updated the food and nonfood components of the 2024 ENAHO poverty lines using quarterly prices. It then averaged the lines by zone using 2025 quarterly ENAHO weights and applied the 2019 ratio of household members to earners. In a 2024 check, the mean absolute difference across INEI’s 28 thresholds was S/ 0.38.

The 2025 EPEN does not identify the IMR zone. Each department and area offers all zones observed there in 2024. Where several apply, the band spans the lowest and highest thresholds. The official underemployment series shown ends in 2024.

<!-- perspective.hours -->
Below 35 weekly hours, willingness and availability for additional hours take priority. Everyone else is assessed using the earnings rule from the 2024 supplement. With INEI thresholds it matched positive earners outside Metropolitan Lima and Callao that year. Within that area there were 1,324 exceptions in 23,280 records.

<!-- perspective.enaho -->
This ENAHO series measures cash earnings. It includes secondary jobs identified through follow-up questions P515. The IMR comparison requires all-job earnings under the EPEN definition for the same year.

<!-- perspective.reading -->

# Hours worked

<!-- workHours.intro -->

<!-- workHours.method -->
Employed residents with 0–168 valid hours are included regardless of pay. Hours refer to actual work last week in the main job (I513T), with hours in other jobs added for the all-jobs measure (I518), including jobs identified by follow-up questions (P515 and P517). Main-job status defines the category. Self-employment includes employers. Age breakdowns start at 15, other breakdowns at 14.

The mean and median use reported hours and annual fac500a weights. The median is the first value reaching 50% of weight. Frequencies round half hours up. The curve smooths these frequencies with a Gaussian kernel, a two-hour bandwidth and reflection at zero.

<!-- workHours.reading -->

# Hours and earnings

<!-- hours.intro -->

<!-- hours.method -->
Gross monthly main-job pay by exact hours worked last week (i513t). Wage earners with p507 equal to 3, 4 or 6, grouped by ocupinf. Pay (p524a1) is multiplied by 260/12, 52/12, 2 or 1 depending on pay frequency. The median is the first amount reaching 50% of weight. Eight selected schedules meet a minimum of 30 observations and Kish effective size of 20 per group. Differences are descriptive.

<!-- hours.reading -->

# Minimum wage

<!-- minimum.intro -->

<!-- minimum.method -->
The general statutory rate at month-end is multiplied by the December 2025 CPI and divided by that month’s CPI. The national index (26 cities) starts in January 2012. Metropolitan Lima covers the full period. Index choice affects measured purchasing power. The legal rate is national. August 2011 uses S/ 675 effective on the 15th, while the blended monthly amount was S/ 640. The April 2018 increase applied to REMYPE-registered microenterprises from May.

<!-- minimum.reading -->

# Poverty and employment

<!-- poverty.intro -->
A household is in monetary poverty when its spending per person falls below the poverty line.

<!-- poverty.method -->
Monetary poverty includes both extreme and non-extreme poverty. Population estimates use individual employment weights. Self-employment includes employers. Other workers include unpaid family workers and remaining occupations.

The share of all workers uses total employment in the selected area. Each poverty rate uses its own worker group. Column shares describe employment composition within each poverty status.

Flags indicate limited data, zero estimated variance or a coefficient of variation above 15%. Totals may differ due to rounding.

<!-- poverty.reading -->

# Gaps between groups

<!-- surveyGaps.intro -->

<!-- surveyGaps.robustness -->
Compare the benchmark with a model that omits industry or reweights the first group. The sample and observed gap stay fixed. Your choice updates the main analysis and its CSV.

<!-- surveyGaps.sample -->
The amounts in soles and population estimates cover workers with positive earnings. Exclusion rates use all workers in each group before applying that filter.

<!-- surveyGaps.gap -->
The measured characteristics and remaining components sum to the gap on the indicated scale. This descriptive breakdown cannot establish discrimination or causality.

<!-- surveyGaps.controls -->
Basic controls include age centered at 40 and its square, education, urban residence, region (Lima and Callao combined), interview month and sex unless groups are defined by sex.

<!-- surveyGaps.industries -->
We also control for the main job’s industry using EPEN’s five groups of primary activities, manufacturing, construction, trade and services.

<!-- surveyGaps.centering -->
Categorical contributions are centered using the pooled distribution of both groups. The intercept absorbs the adjustment.

<!-- surveyGaps.mean -->
Oaxaca–Blinder decomposes the difference in the mean natural logarithm of monthly earnings. The percentage equivalent is 100 × (exp(gap) − 1) and compares geometric means. We convert only the overall gap because percentages for the individual components would not add up.

<!-- surveyGaps.rif -->
Oaxaca–RIF uses recentered influence functions for each group. Spreads subtract percentiles of log earnings. The Gini uses earnings in levels on a 0–100 scale.

<!-- surveyGaps.standard -->
The benchmark pools both groups and includes a group indicator. We multiply differences in mean characteristics by common coefficients. The remaining component captures differences between each group’s coefficients and the benchmark, including the intercept.

<!-- surveyGaps.payroll -->
Private payroll records show how men and women are distributed across firms in formal employment.

<!-- surveyGaps.adjustments -->
Each row retains the previous adjustments except when age is replaced. The remaining gap can include differences in characteristics the survey does not measure. Brackets show 95% intervals.

<!-- surveyGaps.experience -->
We use main-job hours in the previous week and an indicator for zero hours. Potential experience equals age minus years of schooling minus six, with a floor of zero. We use linear and squared terms for age, experience and, where observed, tenure. Pay may itself influence hours and tenure. These adjustments are descriptive.

<!-- surveyGaps.reading -->

# Jobs and pay

<!-- payroll.intro -->

<!-- payroll.method -->
Unweighted monthly count of private wage jobs in MTPE electronic payroll records. One person can hold multiple jobs. Department refers to the establishment. Sex, department, firm size and industry are separate breakdowns. Totals retain unknown categories and small industries omitted from the selector. Records with incomplete fields were retained, including cases in 2024. File revisions may differ from earlier bulletins.

<!-- payroll.pay -->
Mean or median monthly regular pay per job, excluding missing pay. Coverage may change over time. Top coding limits measurement of the upper tail and can affect the mean. Sex, firm size, industry and establishment location are separate breakdowns.

<!-- payroll.reading -->

# Health and pension contributions

<!-- contributions.intro -->

<!-- contributions.payrollMethod -->
Regular monthly pay approximates gross earnings. The MTPE caps published pay at the monthly 99th percentile. Pay can cover part of a month. Assessment bases, subsidized days and actual contributions are unavailable.

Employer health contributions. We simulate 9% for regular EsSalud, with or without EPS, before credits and excluding additional premiums. The assessment floor is one minimum wage, or 4.4 for fishery insurance. The alternative removes both floors. Both scenarios use 6% of pay for the agricultural scheme under Law 31110 and S/ 15 per month for SIS Microempresas.

Employee pensions. We apply 13% of published pay for ONP or 10% for private pension funds, excluding insurance and management fees. We assign zero when no scheme applies. This approximation omits pension assessment floors and special rules.

<!-- contributions.payroll -->
Open payroll records identify each job’s scheme. We simulate contributions on regular monthly pay because the MTPE does not publish full gross earnings or actual contributions.

<!-- contributions.enaho -->
ENAHO records the pension deduction reported by the worker. We estimate health contributions when respondents say their employer pays for EsSalud. The base is gross cash earnings from the main job.

<!-- contributions.method -->
For each row we divide total contributions by total pay and multiply by 100. Each sol of pay has equal weight. Pension deductions come out of wages and do not add to the employer’s health costs.

<!-- contributions.reading -->

# Contract changes

<!-- transitions.intro -->

<!-- transitions.method -->
Matching monthly records is experimental. Each column includes all workers starting with a temporary or permanent main job under regime 728. The department refers to the original establishment. The national total includes jobs with unknown location. Employer continuity compares two dates and allows intervening changes.

For multiple jobs we use the highest pay, breaking ties by the lowest employer code. Multiple jobs with missing pay, repeated matches or missing employer codes leave the main job unresolved. A sole job is eligible without reported pay. Unresolved jobs are excluded at origin and retained at destination alongside other types, including part-time work.

<!-- transitions.reading -->

# Firms and the minimum wage

<!-- exposure.intro -->

<!-- exposure.rule -->
Choose which definition to highlight. Pay below the old minimum remains in both denominators and counts as exposed only in the benchmark.

<!-- exposure.breakdown -->
The final column divides each count by all job-months with positive pay. A job may appear in all three months.

<!-- exposure.method -->
The three months are combined. Each firm’s percentage increase is 100 × total shortfall from the new minimum / sum of wages. The benchmark counts shortfalls for all positive payments below the new minimum. The sensitivity analysis counts only those that also reached the old minimum. The job share divides qualifying job-months by all job-months with positive pay. Both criteria use the same firms and denominators. Quartiles and the group of exposed firms are recalculated. Pooled figures weight firms by previous wage costs and by paid job-months, respectively. The simulation holds employment fixed and does not predict actual adjustments.

Firms are assigned their most frequent department and industry. Firm size and industry stay fixed across exposure definitions. Within each industry, size group shares use that industry’s totals. Industry groups and size limits can vary across periods and territories. Profiles cover all their jobs and average size over active months. Quartiles are local to each territory, with ties split proportionally.

<!-- exposure.reading -->

# Wage inequality

<!-- variance.intro -->

<!-- payroll.selection -->
**Main job.** For each worker, we add up annual pay by employer in millionths of a sol. We select the highest total and break ties by sorting firm codes as text and taking the first. If that firm paid nothing in February or the payment is missing, we exclude that worker for the year.

This rule corrected six selections affected by rounding in 2021 and 2022. Four changed employers with the same February pay. One observation entered the sample in 2021 and another left in 2022.

<!-- variance.sample -->
We take the natural log of published regular monthly pay in June 2026 soles using the Lima CPI. Each worker contributes once per February.

<!-- variance.network -->
The tables follow Kline, Saggio and Sølvsten (2020). The Largest Connected Set is the mobility component with the most observations. The Leave-out Connected Set remains connected after dropping a full worker–firm match for Movers or one observation for stayers. Stayer disturbances are assumed independent across years.

<!-- variance.model -->
The Abowd, Kramarz and Margolis (AKM) model includes worker, firm and year effects. Each network subtracts its estimated year effect from log earnings and holds this adjustment fixed during deletion. Variances use the observation count as divisor. Correlation divides the covariance by the product of the two standard deviations.

<!-- variance.reading -->

# Gender pay gap

<!-- gender.intro -->

<!-- gender.population -->
Formal private employment. One payment per worker each February, ages 20–64.

<!-- gender.sensitivity -->
The last two columns are in log points. Changing the minimum number of Movers only affects which firms enter the comparison. The other checks re-estimate the models. The S/ 600 threshold in June 2026 soles tests sensitivity to small payments.

<!-- gender.identification -->
Card, Cardoso and Kline (2016, QJE, 131, 633–686) use value added per worker to identify low-surplus firms. Without that link, adding a constant to one sex’s firm premiums and subtracting it from worker effects leaves fitted values unchanged. Sorting is identified, while the total firm contribution and mean within-firm premium difference are not.

<!-- gender.anchor -->
Setting mean premiums to zero in hotels and restaurants or across all comparison firms even reverses the sign of the within-firm difference. Neither restriction has independent support in the Peruvian payroll.

<!-- gender.reading -->

# Sources and methods

<!-- methods.intro -->
Yarpuy is an independent academic observatory. We update the figures after validating the new data. Each view identifies its observation period.

<!-- methods.repositories -->
Each repository explains how to download the original data and prepare it in Python or Stata.

<!-- methods.guide -->
## Reading the figures

The nominal wage floor reproduces an official figure. Rates, counts and distributions are Yarpuy calculations from official sources. Transitions, earnings decompositions and firm studies depend on matching or estimation assumptions.

Participation and employment rates use the working-age population. Unemployment uses the labor force. Informality uses employed people in the stated group. A dash marks an unavailable estimate. Asterisks refer to study-specific precision checks.

## EPEN | National Employment Survey, INEI

Residents aged 14 and over. Complete years from 2022 through 2025 use fac300_anual. Lima and Callao form one domain. Maps and profiles use residence.

Employment and occupational status include a separate 2026 Q2 sample with FAC_T300. Quarterly trends group interview months from annual files without reweighting. They differ from official quarters and rolling quarters.

## ENAHO | National Household Survey, INEI

Annual estimates use fac500a and distinguish Lima from Callao. Workers are aged 14+. Informality of the main job and production in the informal sector are separate concepts. A comparable question starts in 2012. Fieldwork changes in 2020 and 2021 matter for interpretation.

Main-job earnings include positive cash pay or net profits. Percentiles combine jobs for earners aged 25–65. Self-employment includes employers unless own-account work is shown separately.

## Payroll | Electronic payroll, MTPE

We use the {{planilla}} to count private jobs by establishment each month from 2020 to 2025, without weights. People can hold multiple jobs. The MTPE caps published pay at the monthly 99th percentile. This affects pay levels and dispersion.

Quarterly and annual job counts are averages of monthly counts. Monthly pay measures use jobs with reported regular pay. Real pay uses the national CPI for the payroll month in December 2025 soles. Firm studies use experimental links across anonymous codes. February samples and pay components are documented for each estimate.

## Prices | CPI and statutory minimum wage

The nominal minimum is the statutory general rate at month-end. Yarpuy estimates purchasing power using Lima or national CPI. National coverage starts in 2012. There is no spatial price adjustment.

Main earnings use CPI for the month before interview. All-job percentiles use annual mean CPI. Earnings below one minimum wage do not establish a legal violation.

## Indices with a 2022 base

The line chart sets the index to 100 in 2022, the first quarter of 2022 or January 2022, according to frequency. {{indice}}

## Employment by status

Groups are defined by the main job. Annual ENAHO and EPEN figures count people. Shares use all employed people, including unpaid workers, as the denominator. Quarterly EPEN comparisons use annual weights for shares and do not extrapolate headcounts.

## Age profiles and hours worked

Following MTPE, youth covers ages 15–29. The comparison with people aged 30 or older excludes 14-year-olds, shown separately in detailed age profiles. Each denominator includes either residents with known labor force status or employed people in that age group. Hiding categories keeps the denominator fixed. The unemployment rate uses the labor force, whereas age profiles show the unemployed share of the population.

Weekly hours include employed people with zero hours or no earnings. Main-job hours and total hours are shown separately. Totals include other jobs identified by ENAHO follow-up questions. Means and medians use reported hours before smoothing.

## Comparing ENAHO and EPEN

The ENAHO and EPEN comparison pairs complete years and combines Lima and Callao by residence. Each survey retains its own weights and 2022 base. Chart shares refer to all employed people. The breakdown of informal employee counts uses the informality rate among employees only.

Employee counts use ENAHO module 500 item P507 (3, 4, 6) and EPEN item C310 (3, 6, 7). Unpaid trainees identified separately by EPEN are excluded from this group. Both surveys classify informal employment in the main job. Differences between estimates may reflect sampling design, questions and weighting.

## Earnings and the minimum wage

{{rmv}} Historical percentiles use their own January–December average. Growth differences in percentage points use unrounded indices.

The earnings curve shows smoothed density. The table and tooltips show the weighted share earning up to each S/ 100 or tenth of a minimum wage, including ties. Shares come directly from observed earnings. The share below one minimum wage excludes earnings exactly at the threshold.

## Wage costs and contributions

The exposure map gives equal weight to all firms with valid pay, including those with zero exposure. The study also reports the average among exposed firms and the simulated increase in aggregate wage costs. Payments predate the increase. The benchmark treats all positive payments below the new minimum as exposed. The sensitivity analysis also requires pay to reach the old minimum and keeps the same firms and denominators.

Contributions are expressed as a share of total pay within each band. Payroll estimates use registered schemes and published regular pay. ENAHO uses gross cash wages, reported pension deductions and estimated EsSalud contributions. Pension deductions come from employee pay. Employers cover health contributions.

## Year-over-year changes

Bars start at zero. Each month, quarter or year is compared with the same period a year earlier. A rate that rises from 50% to 55% increases by 5 percentage points or 10% relative to its starting level. Relative changes use unrounded levels and require a positive baseline. Trends omits changes involving estimates with limited precision.

## My earnings in perspective

In 2024 and 2025, annual weighted earnings deciles are calculated separately for each group and region. Each view requires positive earnings from the selected jobs (main, secondary or all). Groups reflect main-job status. ENAHO uses cash earnings here. EPEN includes in-kind payments and own consumption. Only EPEN totals include monthly shares of irregular payments.

Reference income (IMR) varies by zone and quarter. The assessment requires EPEN earnings across all jobs and working hours. The 2024 thresholds come from the INEI supplement. For that year only, an additional check for Metropolitan Lima and Callao uses earnings excluding irregular payments and nine monthly BCRP references.

For 2025, Yarpuy estimates all 28 thresholds using 2024 ENAHO poverty lines, quarterly 2025 prices and survey weights, and the 2019 ratio of household members to earners. Zone options for each department and area come from the 2024 EPEN. Monthly thresholds in Metropolitan Lima and Callao may differ. The underemployment series retains INEI’s classification through 2024.

## Secondary employment

In Trends, ENAHO records a second-job category in P517 after questions P514 and P515. EPEN identifies actual hours in another job last week (C328_T). Both rates use employed people as their denominator. EPEN may exclude workers temporarily absent from their second job.

## Transitions and earnings gaps

Interviews are matched within the same calendar quarter in consecutive years. ENAHO interviews may be 10 to 14 months apart. All observed EPEN matches are 12 months apart. Profiles compare 2024 characteristics by 2025 formality status. Workers who stay in one category may have changed employers.

Profiles and Oaxaca–Blinder sensitivity checks include hours worked and potential experience, estimated as age minus years of schooling minus six, with a floor of zero. ENAHO also measures tenure in the main occupation. The EPEN analysis retains its benchmark and RIF stability restrictions.

## Research and limitations

Panels describe matched respondents. Decompositions separate statistical contributions. Firm comparisons depend on connectivity and normalization. These estimates alone cannot identify causal effects. See each section for benchmarks, samples and sensitivity checks.

# Jobs and people in Lima and Callao

<!-- levels.intro -->

<!-- levels.payroll -->
We average twelve monthly MTPE private payroll counts. We select one job per identifier nationwide using the highest recorded regular pay, then assign location. Jobs can be concurrent or successive. Public identifiers approximate people. The 99th percentile pay cap can affect job selection but leaves the initial job count unchanged.

<!-- levels.difference -->
Each local level equals its national total times its local share. We multiply the difference in national totals by the mean share, and the difference in shares by the mean national total. These two components sum to the initial difference. Other tests change definitions and must be read separately.

<!-- levels.secondJob -->
For second jobs we count only people outside the first row. ENAHO identifies a private secondary employee job. EPEN observes positive secondary employee income, including imputed values, without identifying employer type. Neither test establishes individual payroll registration.

<!-- levels.source -->
Yarpuy calculations using MTPE payroll and INEI surveys. Without matching people across sources we cannot attribute the remaining difference to a single cause.

<!-- levels.registration -->
Employer registration does not establish that the worker is on payroll.

<!-- levels.reading -->

# ENAHO and EPEN

<!-- compare.intro -->

<!-- compare.method -->
We use annual weights from each survey. ENAHO distinguishes employees, laborers and domestic workers. EPEN also identifies paid trainees. Self-employment includes own-account workers and employers. We retain each survey’s informality classification. Samples, questionnaires and weights differ. This comparison alone cannot identify the cause of a divergence.

Headcount equals the reference population times the relevant share. We multiply the change in each factor by the average of the other at the two endpoints. The components sum to the net change before rounding. These are descriptive estimates.

<!-- compare.rate -->
The informal share of employees fell in both surveys. In ENAHO, growth in total wage employment offset that decline. In EPEN, the share fell further and wage employment grew more slowly.

<!-- compare.services -->
Outside services, both surveys show a decline. Only in ENAHO does the rise in services offset that decline.

<!-- compare.weights -->
For each year we calculate the share of residents aged 14 and over in informal wage employment in 20 age, sex and urban or rural groups. We apply each survey’s shares to the average of the two population estimates for each group. We also hold those group sizes fixed at their 2022 values. These are sensitivity checks. The chart retains the original weights.

<!-- compare.reading -->

# Surveys and payroll by industry

<!-- benchmark.intro -->

<!-- benchmark.jobs -->
Average of twelve monthly job counts. One person can have several jobs.

<!-- benchmark.people -->
One job per identifier each month, prioritising the highest reported pay nationwide. This approximates a worker count.

<!-- benchmark.proportional -->
Sensitivity analysis. Jobs without industry are assumed to follow the observed industry mix.

<!-- benchmark.stable -->
Sensitivity analysis. Missing industries are filled only for employers with one consistent industry in 2023–2024.

<!-- benchmark.method -->
Yarpuy calculations from annual INEI surveys and MTPE open payroll processed on 22 July 2026. Each change compares the final level to the initial level. Distance is the absolute difference in percentage points. Totals are assessed separately. Industry count and coverage vary with grouping and survey precision.

Main jobs of residents aged 14 or over. Includes private employers and staffing agencies, excluding households and public employers. Each survey retains its formality definition. Payroll covers registered private employees, excluding training arrangements. Geography is assigned by establishment and industry by firm.

<!-- benchmark.industry -->
The match is approximate. Surveys use ISIC Rev. 4 divisions. Payroll categories resemble Rev. 3. Telecommunications and travel agencies are included with transport, computing with business services, veterinary activities with health and publishing with manufacturing. Broader groups reduce sensitivity to classification changes.

Both survey endpoints require at least 100 observations, 30 primary sampling units and a coefficient of variation up to 15%. The CSV includes 95% intervals for levels. Distances are descriptive and cannot establish which survey is biased.

<!-- benchmark.reading -->

# About Yarpuy

<!-- about.intro -->
Yarpuy is an independent academic initiative covering all of Peru. It aims to deepen understanding of the Peruvian labor market through rigorous, transparent empirical research on workers, firms, earnings, informality, mobility and inequality.

In northern Quechua, *yarpuy* means “idea” or “thought”. In the Inkawasi-Kañaris variety spoken in parts of Lambayeque and Piura, it also means “to think”. The name connects the observatory’s research mission to its roots in northern Peru.

The estimates are the authors’ own and do not represent official positions.
