// Controles anidados de Oaxaca–Blinder, calculados sobre los momentos
// ponderados de la muestra que entrega Stata en cada réplica.
#include "survey_math.hpp"

V models(const Design& d,const V& weights,bool enaho) {
    int base=d.base, a=base+(enaho?6:4), y=a+1;
    Matrix G(y+1,y+1),excluded(y+1,y+1);
    for (const Row& r:d.rows) r.gram(r.common ? G : excluded,r.w*weights[r.psu]);
    G.mirror();
    excluded.mirror();
    Matrix full=G;
    for (size_t i=0;i<G.values.size();++i) full.values[i]+=excluded.values[i];
    V out;
    double previous=0;
    for (int model=0; model<(enaho?5:4); ++model) {
        const Matrix& moments=model==0 ? full : G;
        double groupA=moments[a][y]/moments[a][a];
        double groupB=(moments[0][y]-moments[a][y])/(moments[0][0]-moments[a][a]);
        double gap=groupA-groupB;
        vector<int> index;
        int extra=(model<=1 ? 0 : 2*(model-1));
        for (int j=0;j<base+extra;++j) {
            if (model>=3 && (j==1 || j==2)) continue; // Sustituir edad por experiencia.
            index.push_back(j);
        }
        index.push_back(a);
        int k=index.size();
        Matrix X(k,k),rhs(k,1);
        for (int i=0;i<k;++i) {
            rhs[i][0]=moments[index[i]][y];
            for (int j=0;j<=i;++j) X[i][j]=moments[index[i]][index[j]];
        }
        Matrix coef=solve(X,rhs);
        double residual=coef[k-1][0];
        out.insert(out.end(),{gap,gap-residual,residual});
        if (model>0) out.push_back(residual-previous);
        previous=residual;
    }
    return out;
}

int main(int argc,char** argv) {
    try {
        check(argc==5,"Se requieren estados PCG64, salida y matrices de EPEN y ENAHO");
        string path=argv[2];
        ofstream f(path+".part");
        f<<"period,region,area,group,metric,n,num,den,estimate,se,lower,upper,flag\n"<<setprecision(17);
        for (bool ep:{true,false}) {
            auto W=draws(argv[1],ep);
            for (string contrast:{"formal","gender","salaried"}) {
                if (!ep && contrast!="salaried") continue;
                Design d(argv[ep?3:4],contrast,ep,true,true,W[0].size());
                string prefix=string("2025,00,")+(ep?"epen,":"enaho,")+contrast+",";
                int common[2]={};
                for (const Row& r:d.rows) if (r.common) ++common[r.a?0:1];
                for (int i=0;i<2;++i) {
                    string side=i==0?"a":"b";
                    f<<prefix<<"full."<<side<<","<<d.count[i]<<",,,"<<d.count[i]<<",,,,0\n";
                    f<<prefix<<"common."<<side<<","<<common[i]<<",,,"<<common[i]<<",,,,0\n";
                }
                vector<string> labels;
                for (string model:{"reference","industry","hours","experience","tenure"}) {
                    if (ep && model=="tenure") continue;
                    for (string part:{"gap","composition","structure","delta"})
                        if (model!="reference" || part!="delta") labels.push_back(model+"."+part);
                }
                auto reps=replicate(W,[&](const V& w,int){return models(d,w,!ep);});
                report(f,prefix,labels,reps);
            }
        }
        f.close();
        check(f && rename((path+".part").c_str(),path.c_str())==0,"Error al guardar los controles");
    } catch(const exception& error) { cerr<<error.what()<<"\n"; return 1; }
}
