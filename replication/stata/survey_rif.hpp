// Funciones de influencia recentradas y ajuste de cada distribución.
#pragma once
#include "survey_math.hpp"
using Five=array<double,5>;
const vector<string> measures={"mean","p50p10","p90p10","p90p50","gini"};

struct Fit {
    Matrix gram, rhs, beta;
    Five target{};
    double effective=0, largest=0, mean=0;
    array<double,3> mass{}, quantile{};
    Fit(int n):gram(n,n),rhs(n,5),beta(n,5) {}
};

// Las observaciones con ingreso idéntico reciben una única función de influencia.
struct Distribution {
    V income,logIncome;
    Distribution(Design& design) {
        for (const auto& r:design.rows) income.push_back(r.income);
        sort(income.begin(),income.end());
        income.erase(unique(income.begin(),income.end()),income.end());
        for (double v:income) logIncome.push_back(log(v));
        for (auto& r:design.rows)
            r.bin=lower_bound(income.begin(),income.end(),r.income)-income.begin();
    }
    vector<Five> evaluate(const V& p, Fit& fit, double bandwidth, bool smooth) const {
        int n=p.size();
        V cdf(n),dist(n);
        double mean=0,mu=0;
        for (int i=0;i<n;++i) {
            cdf[i]=(i==0?0:cdf[i-1])+p[i];
            mean+=p[i]*logIncome[i];
            mu+=p[i]*income[i];
        }
        auto qindex=[&](double q) {
            return int(lower_bound(cdf.begin(),cdf.end(),q)-cdf.begin());
        };
        double variance=0,gini=0,running=0;
        for (int i=0;i<n;++i) {
            double dev=logIncome[i]-mean;
            variance+=p[i]*dev*dev;
            running+=p[i]*income[i];
            dist[i]=income[i]*(2*cdf[i]-1)+mu-2*running;
            gini+=p[i]*dist[i]/(2*mu);
        }
        double iqr=logIncome[qindex(.75)]-logIncome[qindex(.25)];
        double h=.9*min(sqrt(variance),iqr/1.349)*pow(fit.effective,-.2)*bandwidth;
        check(h>0 && gini>=0 && gini<1,"Densidad o Gini inválidos");
        array<double,3> probs={.1,.5,.9}, q;
        Matrix qr(n,3);
        for (int j=0;j<3;++j) {
            int k=qindex(probs[j]);
            fit.mass[j]=p[k];
            fit.quantile[j]=income[k];
            q[j]=logIncome[k];
            auto phi=[&](double z) {return .5+.5*erf(z/sqrt(2.));};
            if (smooth) {
                double lo=logIncome.front()-5*h,hi=logIncome.back()+5*h;
                for (int s=0;s<42;++s) {
                    double mid=(lo+hi)/2,F=0;
                    for (int i=0;i<n;++i) F+=p[i]*phi((mid-logIncome[i])/h);
                    if (F<probs[j]) lo=mid; else hi=mid;
                }
                q[j]=(lo+hi)/2;
            }
            double density=0, F=0;
            for (int i=0;i<n;++i) {
                double z=(q[j]-logIncome[i])/h;
                qr[i][j]=smooth?phi(z):(i<=k);
                F+=p[i]*qr[i][j];
                density+=p[i]*exp(-.5*z*z);
            }
            density/=h*sqrt(2*acos(-1.));
            check(density>1e-12,"Densidad insuficiente");
            for (int i=0;i<n;++i) qr[i][j]=q[j]+(F-qr[i][j])/density;
        }
        fit.mean=mu;
        fit.target={mean,q[1]-q[0],q[2]-q[0],q[2]-q[1],gini};
        vector<Five> rif(n);
        for (int i=0;i<n;++i)
            rif[i]={logIncome[i],qr[i][1]-qr[i][0],qr[i][2]-qr[i][0],qr[i][2]-qr[i][1],
                    (dist[i]-gini*income[i])/mu};
        return rif;
    }
};

// Estimar la probabilidad de pertenecer a A. Las réplicas parten del ajuste
// inicial y vuelven a estimar todos los coeficientes.
V logit(const Design& d,const V& w,double total,V& beta) {
    int k=d.base;
    V eta(w.size());
    for (int step=0;step<35;++step) {
        Matrix gram(k,k),score(k,1);
        for (size_t i=0;i<w.size();++i) {
            if (w[i]==0) continue;
            auto& r=d.rows[i];
            double z=0;
            for (int j=0;j<r.n;++j) z+=r.x[j]*beta[r.col[j]];
            eta[i]=z;
            double prob=1/(1+exp(-z)), v=w[i]/total, error=v*(r.a-prob);
            for (int j=0;j<r.n;++j) score[r.col[j]][0]+=r.x[j]*error;
            r.gram(gram,v*prob*(1-prob));
        }
        double peak=0;
        for (double x:score.values) peak=max(peak,abs(x));
        if (peak<2e-10) return eta;
        auto change=solve(gram,score);
        double stepSize=1;
        for (double x:change.values) stepSize=max(stepSize,abs(x)/5.);
        for (int j=0;j<k;++j) beta[j]+=change[j][0]/stepSize;
    }
    throw runtime_error("No convergió el modelo de propensión");
}

Fit fit(const Design& d,const Distribution& distribution,const V& w,double total,
        bool first,double bandwidth,bool smooth) {
    Fit f(d.base);
    V p(distribution.income.size());
    double ss=0;
    for (size_t i=0;i<w.size();++i) {
        const Row& r=d.rows[i];
        if (r.a!=first || w[i]==0) continue;
        double v=w[i]/total;
        ss+=v*v;
        f.largest=max(v,f.largest);
        p[r.bin]+=v;
        r.gram(f.gram,v);
    }
    f.gram.mirror();
    f.effective=1/ss;
    auto rif=distribution.evaluate(p,f,bandwidth,smooth);
    for (size_t i=0;i<w.size();++i) {
        const Row& r=d.rows[i];
        if (r.a!=first || w[i]==0) continue;
        const Five& y=rif[r.bin];
        for (int j=0;j<r.n;++j) {
            double a=w[i]/total*r.x[j];
            double* rhs=f.rhs[r.col[j]];
            for (int k=0;k<5;++k) rhs[k]+=a*y[k];
        }
    }
    f.beta=solve(f.gram,f.rhs);
    for (int j=0;j<5;++j)
        check(abs(f.rhs[0][j]-f.target[j])<1e-8,"La media de las funciones de influencia difiere");
    return f;
}
