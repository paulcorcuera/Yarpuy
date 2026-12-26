// Design-only diagnostics for two-way FE after removing the fitted year term.
// Adapted from Mercado-Laboral-Peru/code/analisis/akm_projection.cpp.
// No earnings or original identifiers are needed.
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <iostream>
#include <numeric>
#include <random>
#include <stdexcept>
#include <vector>
#include <omp.h>
#ifdef _WIN32
#include <fcntl.h>
#include <io.h>
#endif

using Vec = std::vector<double>;
using Codes = std::vector<int>;
void check(bool ok, const char *msg) {
    if (!ok) throw std::runtime_error(msg);
}
double dot(const Vec &x, const Vec &y) {
    return std::inner_product(x.begin(),x.end(),y.begin(),0.);
}
struct Edge { int j; double weight; };
struct Graph {
    int n, nf, nw;
    double stayer_max=0.;
    Codes firm, begin{0}, ptr{0};
    Vec count, diag, pivot;
    std::vector<Edge> edges;  // Strict upper triangle of the mover Laplacian (sign reversed).

    Graph(const Codes &w, const Codes &f) : n(w.size()), nf(*std::max_element(f.begin(),f.end())+1),
            nw(w.back()+1), count(nf), diag(nf) {
        check(nf>=2 && nf<=n && nw>=2 && nw<=n, "Invalid dimensions");
        std::vector<std::vector<Edge>> adj(nf);
        for(int a=0,b; a<n; a=b) {
            for(b=a+1; b<n && w[b]==w[a]; ++b) {}
            check(b-a>=2 && w[a]==(a?w[a-1]+1:0), "Invalid worker runs");
            for(int i=a;i<b;++i) {
                check(f[i]>=0 && (i==a || f[i]>=f[i-1]), "Unsorted employer codes");
                ++count[f[i]];
            }
            if(f[a]==f[b-1]) {
                stayer_max=std::max(stayer_max,1./(b-a));
                continue;
            }
            firm.insert(firm.end(),f.begin()+a,f.begin()+b);
            begin.push_back(firm.size());
            // Absorb each worker, including all repeats of a given match.
            for(int i=a;i<b;++i) for(int k=i+1;k<b;++k) if(f[i]!=f[k]) {
                double c=1./(b-a);
                diag[f[i]]+=c;
                diag[f[k]]+=c;
                adj[f[i]].push_back({f[k],c});
            }
        }
        pivot=diag;
        for(int i=0;i<nf;++i) {
            check(diag[i]>0,"Isolated employer");
            auto &row=adj[i];
            std::sort(row.begin(),row.end(),[](Edge a, Edge b){return a.j<b.j;});
            for(auto e:row) {
                if(int(edges.size())>ptr.back() && edges.back().j==e.j)
                    edges.back().weight+=e.weight;
                else edges.push_back(e);
            }
            ptr.push_back(edges.size());
            // Incomplete LDL' preconditioner, dropping off-diagonal fill.
            pivot[i]=std::max(.05*diag[i], pivot[i]);
            for(int k=ptr[i];k<ptr[i+1];++k) {
                auto e=edges[k];
                pivot[e.j]-=e.weight*e.weight/pivot[i];
            }
        }
    }

    void multiply(const Vec &x, Vec &y) const {
        // Add dd'/sum(d) with d=employment counts. This enforces a weighted-zero
        // firm mean and does not affect the quadratic form of a zero-sum RHS.
        double shift=dot(x,count)/n;
        for(int i=0;i<nf;++i) y[i]=diag[i]*x[i]+count[i]*shift;
        for(int i=0;i<nf;++i) {
            double sum=0;
            for(int k=ptr[i];k<ptr[i+1];++k) {
                auto e=edges[k];
                sum+=e.weight*x[e.j];
                y[e.j]-=e.weight*x[i];
            }
            y[i]-=sum;
        }
    }
    void precondition(Vec &x) const {
        for(int i=0;i<nf;++i) {
            x[i]/=pivot[i];
            for(int k=ptr[i];k<ptr[i+1];++k) x[edges[k].j]+=edges[k].weight*x[i];
        }
        for(int i=nf-1;i>=0;--i) {
            double sum=0;
            for(int k=ptr[i];k<ptr[i+1];++k) sum+=edges[k].weight*x[edges[k].j];
            x[i]+=sum/pivot[i];
        }
    }
    Vec solve(const Vec &b) const {
        Vec x(nf), r=b, z(nf), p(nf);
        double norm=dot(b,b), last=1.;
        if(norm==0) return x;
        for(int step=0;step<2000;++step) {
            z=r;
            precondition(z);
            double s=dot(z,r), beta=s/last;
            for(int i=0;i<nf;++i) p[i]=z[i]+beta*p[i];
            multiply(p,z);
            double alpha=s/dot(z,p);
            for(int i=0;i<nf;++i) {
                x[i]+=alpha*p[i];
                r[i]-=alpha*z[i];
            }
            last=s;
            if(dot(r,r)<1e-20*norm) {
                multiply(x,z);
                for(int i=0;i<nf;++i) z[i]-=b[i];
                if(dot(z,z)<1e-16*norm) return x;
                break;
            }
        }
        std::cerr<<"Laplacian solve failed its residual check\n";
        std::abort();
    }

    double trace(std::mt19937_64 &rng) const {
        // Hutchinson estimate of tr[(D - dd'/n)L^+], D=diag(d).
        Vec b(nf);
        for(int j=0;j<nf;++j) b[j]=std::sqrt(count[j])*((rng()&1)?1:-1);
        double mean=std::accumulate(b.begin(),b.end(),0.)/n;
        for(int j=0;j<nf;++j) b[j]-=count[j]*mean;
        return dot(b,solve(b));
    }

    void sketch(std::mt19937_64 &rng, Vec &sums) const {
        // Mz for independent standard Gaussian z and M=I-H. Stayers have
        // leverage 1/T and zero within-worker firm variation.
        std::normal_distribution<double> normal;
        Vec b(nf), z(firm.size());
        for(size_t t=1;t<begin.size();++t) {
            int a=begin[t-1], end=begin[t];
            double mean=0;
            for(int i=a;i<end;++i) mean+=(z[i]=normal(rng));
            mean/=end-a;
            for(int i=a;i<end;++i) b[firm[i]]+=(z[i]-=mean);
        }
        auto x=solve(b);
        for(size_t t=1;t<begin.size();++t) {
            int a=begin[t-1], end=begin[t];
            double mean=0;
            for(int i=a;i<end;++i) mean+=x[firm[i]];
            mean/=end-a;
            for(int i=a;i<end;++i) {
                double r=z[i]+mean-x[firm[i]];
                sums[i]+=r*r;
            }
        }
    }
    double leverage(int i) const {
        int t=std::upper_bound(begin.begin(),begin.end(),i)-begin.begin();
        double share=1./(begin[t]-begin[t-1]);
        Vec b(nf);
        b[firm[i]]=1.;
        for(int k=begin[t-1];k<begin[t];++k) b[firm[k]]-=share;
        return share+dot(b,solve(b));
    }
};

int main(int argc,char **argv) try {
#ifdef _WIN32
    _setmode(_fileno(stdin),_O_BINARY);
#endif
    check(argc==5,"Expected trace probes, leverage probes, seed and threads");
    int traces=std::stoi(argv[1]), draws=std::stoi(argv[2]), seed=std::stoi(argv[3]), threads=std::stoi(argv[4]);
    check(traces>=2 && draws>=2 && threads>0 && threads<=64,"Invalid settings");
    int n;
    check(std::fread(&n,sizeof(int),1,stdin)==1 && n>0 && n<100000000,"Invalid input length");
    Codes w(n),f(n);
    for(auto p:{w.data(),f.data()}) check(std::fread(p,sizeof(int),n,stdin)==size_t(n),"Truncated input");
    Graph g(w,f);
    Vec trace(traces), s(g.firm.size());
    std::vector<Vec> partial(threads,Vec(s.size()));
    double start=omp_get_wtime();
    std::cerr<<g.nf<<" firms, "<<g.edges.size()<<" distinct edges\n";
    omp_set_num_threads(threads);
    #pragma omp parallel for schedule(static)
    for(int j=0;j<traces;++j) {
        std::mt19937_64 rng(seed+j);
        trace[j]=g.trace(rng);
    }
    double avg=std::accumulate(trace.begin(),trace.end(),0.)/traces;
    double var=0.;
    for(double x:trace) var+=(x-avg)*(x-avg);
    double se=std::sqrt(var/traces/(traces-1));
    std::cerr<<"Trace "<<avg<<" SE "<<se<<" time "<<omp_get_wtime()-start<<"\n";
    #pragma omp parallel for schedule(static)
    for(int j=0;j<draws;++j) {
        std::mt19937_64 rng(seed+traces+j);
        g.sketch(rng,partial[omp_get_thread_num()]);
    }
    for(auto &v:partial) for(size_t i=0;i<s.size();++i) s[i]+=v[i]/draws;
    // For the fixed true maximizer, draws*s/(1-h) is chi-squared(draws).
    // Its one-sided Chernoff bound controls the probability of screening
    // out the maximum. Only use exact column solves for the reported value.
    double factor=1.;
    while(.5*draws*(factor-1-std::log(factor))<std::log(1e10)) factor+=.001;
    int winner=std::min_element(s.begin(),s.end())-s.begin();
    double best=std::max(g.stayer_max,g.leverage(winner));
    Codes candidates;
    for(int i=0;i<int(s.size());++i) if(s[i]<=factor*(1.-best+1e-9)) candidates.push_back(i);
    std::sort(candidates.begin(),candidates.end(),[&](int i,int j){return s[i]<s[j];});
    std::cerr<<"Screen "<<candidates.size()<<" candidates, initial "<<best<<" time "<<omp_get_wtime()-start<<"\n";
    int evaluated=0;
    for(int a=0;a<int(candidates.size()) && s[candidates[a]]<=factor*(1.-best+1e-9); ) {
        int stop=std::min(int(candidates.size()),a+threads);
        #pragma omp parallel for reduction(max:best)
        for(int k=a;k<stop;++k) best=std::max(best,g.leverage(candidates[k]));
        evaluated=a=stop;
    }
    std::cout.precision(17);
    std::cout<<n<<" "<<g.nw<<" "<<g.nf<<" "<<avg<<" "<<se<<" "<<best<<" "<<evaluated<<"\n";
    std::cerr<<"Done in "<<omp_get_wtime()-start<<" s\n";
} catch(const std::exception &e) {
    std::cerr<<e.what()<<"\n";
    return 1;
}
