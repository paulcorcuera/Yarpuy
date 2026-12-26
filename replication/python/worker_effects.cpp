// Una red por ajuste. Adaptado de Mercado-Laboral-Peru/code/analisis/cck_fit.cpp.
// Absorb worker effects with pair differences; solve for firm and control effects.
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstdint>
#include <numeric>
#include <vector>
#ifdef _WIN32
#include <fcntl.h>
#include <io.h>
#endif
using namespace std;
using D = vector<double>;
struct Edge {int i, j; double w;};

template <class T> vector<T> readvec(int n) {
    vector<T> a(n);
    if (fread(a.data(),sizeof(T),n,stdin)!=size_t(n)) exit(2);
    return a;
}

int main() {
#ifdef _WIN32
    _setmode(_fileno(stdin),_O_BINARY);
    _setmode(_fileno(stdout),_O_BINARY);
#endif
    const auto header=readvec<int>(4);
    int n=header[0], nf=header[1], p=header[2], equal=header[3];
    auto worker=readvec<int>(n), firm=readvec<int>(n);
    auto t=readvec<int>(n), a=readvec<int>(n);
    D y=readvec<double>(n);
    vector<Edge> edge;
    edge.reserve(n);
    int k=nf+p;
    D cross(k*p), diag(k), b(k);
    // Within-worker cross-products: each unordered pair contributes 1/T_i
    // times its differenced outer product, or 1/T_i² under person weighting.
    for (int l=0, r; l<n; l=r) {
        r=l+1;
        while (r<n && worker[r]==worker[l]) ++r;
        double w=1./(r-l);
        if (equal) w/=(r-l);
        for(int u=l;u<r;u++) for(int v=l;v<u;v++) {
            int i=firm[u], j=firm[v];
            double dy=(y[u]-y[v])*w;
            if(i!=j) {
                edge.push_back({i,j,w});
                diag[i]+=w; diag[j]+=w;
                b[i]+=dy; b[j]-=dy;
            }
            int col[]={t[u],t[v],a[u],a[v]};
            double s[]={1.,-1.,1.,-1.};
            for(int h=0;h<4;h++) if(col[h]>=0) {
                int c=col[h];
                b[nf+c]+=s[h]*dy;
                if(i!=j) {
                    cross[i*p+c]+=w*s[h];
                    cross[j*p+c]-=w*s[h];
                }
                for(int z=0;z<4;z++) if(col[z]>=0)
                    cross[(nf+c)*p+col[z]]+=s[h]*s[z]*w;
            }
        }
    }
    for(int i=nf;i<k;i++) diag[i]=cross[i*p+i-nf];
    for(auto &d:diag) {
        if(!(d>0)) return 3;
        d=1./d;
    }
    // Project away the unweighted constant in the firm block at every step.
    auto project=[&](D& x) {
        double center=accumulate(x.begin(),x.begin()+nf,0.)/nf;
        for(int i=0;i<nf;i++) x[i]-=center;
    };
    auto times=[&](const D& x,D& v) {
        fill(v.begin(),v.end(),0.);
        for(auto e:edge) {
            double d=e.w*(x[e.i]-x[e.j]);
            v[e.i]+=d; v[e.j]-=d;
        }
        for(int i=0;i<k;i++) {
            double sum=0.;
            const double *c=&cross[i*p];
            for(int j=0;j<p;j++) sum+=c[j]*x[nf+j];
            v[i]+=sum;
            if(i<nf) for(int j=0;j<p;j++) v[nf+j]+=c[j]*x[i];
        }
        project(v);
    };
    project(b);
    D x(k), r=b, z(k), v(k), d(k);
    auto precondition=[&]() {
        for(int i=0;i<k;i++) z[i]=diag[i]*r[i];
        project(z);
        return inner_product(z.begin(),z.end(),r.begin(),0.);
    };
    double rho=precondition(), initial=rho;
    d=z;
    int iter=0;
    for(;iter<3000 && rho>1.e-20*initial;iter++) {
        times(d,v);
        double denom=inner_product(d.begin(),d.end(),v.begin(),0.);
        if(!(denom>0.)) return 4;
        double alpha=rho/denom;
        for(int i=0;i<k;i++) { x[i]+=alpha*d[i]; r[i]-=alpha*v[i]; }
        double next=precondition();
        for(int i=0;i<k;i++) d[i]=z[i]+(next/rho)*d[i];
        rho=next;
    }
    times(x,v);
    for(int i=0;i<k;i++) r[i]=b[i]-v[i];
    double rel=sqrt(precondition()/initial);
    if(!(rel<1.e-9)) return 5;
    x.push_back(iter);
    x.push_back(rel);
    return fwrite(x.data(),sizeof(double),x.size(),stdout)==x.size()?0:6;
}
