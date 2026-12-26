// Álgebra, diseño y remuestreo para los auxiliares de Stata. C++17 y GCC.
#pragma once
#include <algorithm>
#include <array>
#include <atomic>
#include <cmath>
#include <cstdint>
#include <cstdlib>
#include <fstream>
#include <iomanip>
#include <iostream>
#include <map>
#include <numeric>
#include <set>
#include <stdexcept>
#include <string>
#include <thread>
#include <vector>
using namespace std;
using V = vector<double>;
constexpr int REPS = 499;

inline void check(bool ok, string msg) {
    if (!ok) throw runtime_error(msg);
}

struct Matrix {
    int n, k;
    V values;
    Matrix(int n, int k): n(n), k(k), values(n*k) {}
    double* operator[](int i) { return values.data() + i*k; }
    const double* operator[](int i) const { return values.data() + i*k; }
    void mirror() {
        for (int i=0; i<n; ++i)
            for (int j=0; j<i; ++j) (*this)[j][i] = (*this)[i][j];
    }
};

// Cholesky de las ecuaciones normales. Lee el triángulo inferior de A.
Matrix solve(Matrix A, Matrix B) {
    int n=A.n;
    for (int i=0; i<n; ++i) {
        for (int j=0; j<=i; ++j) {
            double s=A[i][j];
            for (int r=0; r<j; ++r) s-=A[i][r]*A[j][r];
            if (i==j) {
                check(s>1e-17,"Matriz singular");
                A[i][j]=sqrt(s);
            } else A[i][j]=s/A[j][j];
        }
    }
    for (int j=0; j<B.k; ++j) {
        for (int i=0; i<n; ++i) {
            for (int r=0; r<i; ++r) B[i][j]-=A[i][r]*B[r][j];
            B[i][j]/=A[i][i];
        }
        for (int i=n-1; i>=0; --i) {
            for (int r=i+1; r<n; ++r) B[i][j]-=A[r][i]*B[r][j];
            B[i][j]/=A[i][i];
        }
    }
    return B;
}

// Estado inicial de NumPy para SeedSequence([24122026, r]). La semilla
// es independiente del número de hilos y común entre especificaciones.
using U128=unsigned __int128;
U128 parse128(string text) {
    check(text.size()==32,"Estado PCG64");
    return (U128(stoull(text.substr(0,16),nullptr,16))<<64) | stoull(text.substr(16),nullptr,16);
}
struct PCG {
    U128 state,inc;
    bool spare=false;
    uint32_t high=0;
    uint32_t next() {
        if (spare) { spare=false; return high; }
        U128 mult=(U128(0x2360ed051fc65da4ULL)<<64) | 0x4385df649fccf645ULL;
        state=state*mult+inc;
        uint64_t x=uint64_t(state>>64)^uint64_t(state);
        int r=state>>122;
        uint64_t u=(x>>r)|(x<<((-r)&63));
        high=u>>32;
        spare=true;
        return uint32_t(u);
    }
    uint32_t integer(uint32_t m) {
        uint64_t v;
        do v=uint64_t(next())*m; while (uint32_t(v)<uint32_t(-m)%m);
        return v>>32;
    }
};

vector<V> draws(const string& path, bool ep) {
    vector<int> sizes = ep ? vector<int>{4342,4712,1133,707,1050,220,564,326}
                           : vector<int>{1028,1074,480,449,783,273,897,375};
    int units=accumulate(sizes.begin(),sizes.end(),0);
    vector<V> out(REPS+1,V(units));
    fill(out.front().begin(),out.front().end(),1.);
    ifstream in(path);
    string line;
    getline(in,line);
    for (int rep=0; rep<REPS; ++rep) {
        check(bool(getline(in,line)),"Faltan estados de remuestreo");
        if (line.back()=='\r') line.pop_back();
        size_t k=line.find(',');
        check(stoi(line.substr(0,k))==rep,"Orden de las réplicas");
        PCG rng{parse128(line.substr(k+1,32)),parse128(line.substr(k+34))};
        V& wt=out[rep+1];
        int offset=0;
        for (int m:sizes) {
            for (int i=0; i<m-1; ++i) ++wt[offset+rng.integer(m)];
            for (int j=0; j<m; ++j) wt[offset+j]*=double(m)/(m-1);
            offset+=m;
        }
    }
    return out;
}

template <typename Func>
vector<V> replicate(const vector<V>& weights, Func f) {
    vector<V> out(weights.size());
    atomic<int> next(0);
    int workers=getenv("YARPUY_WORKERS") ? stoi(getenv("YARPUY_WORKERS")) : 5;
    check(workers>0 && workers<=64,"YARPUY_WORKERS fuera de rango");
    vector<thread> threads;
    vector<exception_ptr> errors(workers);
    for (int j=0; j<workers; ++j) threads.emplace_back([&,j] {
        try {
            for (int k=next++; k<int(weights.size()); k=next++) out[k]=f(weights[k],k);
        } catch (...) {
            errors[j]=current_exception();
            next=int(weights.size());
        }
    });
    for (auto& t:threads) t.join();
    for (auto& error:errors) if (error) rethrow_exception(error);
    return out;
}

void report(ostream& f, string prefix, const vector<string>& labels, const vector<V>& reps) {
    check(reps.size()==REPS+1,"Réplicas faltantes");
    for (auto& row:reps) check(row.size()==labels.size(),"Resultados incompletos");
    for (size_t j=0; j<labels.size(); ++j) {
        V x;
        for (size_t r=1; r<reps.size(); ++r) {
            check(isfinite(reps[r][j]),"Réplica no finita");
            x.push_back(reps[r][j]);
        }
        double mean=accumulate(x.begin(),x.end(),0.)/REPS, variance=0;
        for (double a:x) variance+=(a-mean)*(a-mean);
        sort(x.begin(),x.end());
        auto percentile=[&](double q) {
            double index=q*(REPS-1);
            int i=int(index);
            return x[i]+(index-i)*(x[i+1]-x[i]);
        };
        f<<prefix<<labels[j]<<","<<REPS<<",,,"<<reps[0][j]<<","<<sqrt(variance/(REPS-1))
         <<","<<percentile(.025)<<","<<percentile(.975)<<",0\n";
    }
}

// Una fila guarda solo los indicadores activos y los regresores continuos.
struct Row {
    int n=0,psu,bin=0;
    bool a,common;
    double w,income;
    int col[18];
    double x[18];
    void add(int j,double value) {
        if (value!=0) { col[n]=j; x[n++]=value; }
    }
    void gram(Matrix& G,double w) const {
        for (int i=0; i<n; ++i) {
            double* g=G[col[i]];
            double v=w*x[i];
            for (int j=0; j<=i; ++j) g[col[j]]+=v*x[j];
        }
    }
};

struct Design {
    vector<Row> rows;
    vector<string> block;
    int base;
    double total[2]={}, positive[2]={}, zeros[2]={};
    set<int> units[2];
    int count[2]={};
    Design(const string& path,string contrast,bool ep,bool sector,bool controls,int npsu) {
        bool gender=contrast=="gender";
        int departments=ep ? 23 : 24;
        block={"intercept","age","age","education","education","education"};
        if (!gender) block.push_back("sex");
        block.push_back("urban");
        block.insert(block.end(),departments,"department");
        block.insert(block.end(),11,"month");
        if (sector) block.insert(block.end(),4,"sector");
        base=block.size();
        ifstream in(path);
        double age,hours,experience,tenure;
        int psu,edu,sex,urban,dep,month,industry,employee,formal;
        Row r;
        while (in>>psu>>r.w>>r.income>>age>>edu>>sex>>urban>>dep>>month>>industry
                 >>employee>>formal>>hours>>experience>>tenure) {
            if (contrast=="salaried" && !employee) continue;
            r.psu=psu-1;
            check(psu>0 && psu<=npsu && r.w>0 && r.income>=0,"Revisar peso, UPM o ingreso");
            r.a=gender ? sex==1 : formal;
            int side=r.a ? 0 : 1;
            total[side]+=r.w;
            if (r.income==0) { zeros[side]+=r.w; continue; }
            count[side]++;
            positive[side]+=r.w;
            units[side].insert(r.psu);
            r.n=0;
            r.add(0,1);
            double z=(age-40)/10;
            r.add(1,z); r.add(2,z*z);
            if (edu>1) r.add(edu+1,1);
            int k=6;
            if (!gender) r.add(k++,sex==2);
            r.add(k++,urban);
            if (ep && dep>7) --dep;
            if (dep>1) r.add(k+dep-2,1);
            k+=departments;
            if (month>1) r.add(k+month-2,1);
            k+=11;
            if (sector && industry>1) r.add(k+industry-2,1);
            if (controls) {
                r.common=hours>=0 && hours<=168 && experience>=0 && (ep || tenure>=0);
                k=base;
                if (r.common) {
                    r.add(k,(hours-40)/10); r.add(k+1,hours==0);
                    double e=(experience-20)/10;
                    r.add(k+2,e); r.add(k+3,e*e);
                    if (!ep) { r.add(k+4,tenure/10); r.add(k+5,(tenure/10)*(tenure/10)); }
                }
                r.add(k+(ep ? 4 : 6),r.a);
                r.add(k+(ep ? 5 : 7),log(r.income));
            }
            rows.push_back(r);
        }
        check(in.eof() && rows.size()>1000,"Lectura de la muestra de Stata");
    }
};
