# Independent reference: R's power.prop.test (strict=FALSE) re-implemented with scipy, solving n by root-finding.
import json, sys, random
from scipy.stats import norm
from scipy.optimize import brentq
from math import sqrt
def power(n, p1, p2, sig, tside):
    qu = norm.isf(sig / tside); d = abs(p1 - p2); q1, q2 = 1 - p1, 1 - p2
    return norm.cdf((sqrt(n * d * d) - qu * sqrt((p1 + p2) * (q1 + q2) / 2)) / sqrt(p1 * q1 + p2 * q2))
def n_for(p1, p2, sig=0.05, pw=0.8, tside=2):
    return brentq(lambda n: power(n, p1, p2, sig, tside) - pw, 2, 1e10, xtol=1e-9)
random.seed(7); cases = []
for _ in range(300):
    p1 = random.choice([0.003, 0.01, 0.02, 0.035, 0.05, 0.1, 0.2, 0.4, 0.6]) * random.uniform(0.8, 1.2)
    lift = random.uniform(0.02, 0.8)
    if p1 * (1 + lift) >= 0.99: continue
    sig = random.choice([0.01, 0.05, 0.1]); pw = random.choice([0.8, 0.9, 0.95]); ts = random.choice([1, 2])
    cases.append(dict(p1=p1, lift=lift, alpha=sig, power=pw, sides=ts, n=n_for(p1, p1 * (1 + lift), sig, pw, ts)))
json.dump(cases, sys.stdout)
