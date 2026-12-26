// Descomposición por bloques de covariables. Los pesos varían en cada
// réplica y se calculan de nuevo los percentiles, la densidad y los ajustes.
#include "survey_rif.hpp"
using Components=map<string,Five>;

Components decompose(const Design& d, Fit& A, Fit& B, Fit& C,double share) {
    int k=d.base;
    Matrix gram(k-1,k-1),rhs(k-1,5);
    for (const Fit* fit:{&A,&B}) {
        double w=fit==&A ? share : 1-share;
        const double* x=fit->gram[0];
        for (int i=1;i<k;++i) {
            for (int j=1;j<=i;++j)
                gram[i-1][j-1]+=w*(fit->gram[i][j]-x[i]*x[j]);
            for (int j=0;j<5;++j)
                rhs[i-1][j]+=w*(fit->rhs[i][j]-x[i]*fit->target[j]);
        }
    }
    auto slopes=solve(gram,rhs);
    Matrix pooled(k,5);
    V center(k);
    for (int i=1;i<k;++i) {
        for (int j=0;j<5;++j) pooled[i][j]=slopes[i-1][j];
        if (d.block[i]!="age")
            center[i]=share*A.gram[0][i]+(1-share)*B.gram[0][i];
    }
    // Normalización común de indicadores para absorber la base omitida
    // en la constante de cada ajuste y conservar la suma por bloques.
    for (Matrix* beta:{&A.beta,&B.beta,&C.beta,&pooled})
        for (int i=1;i<k;++i)
            for (int j=0;j<5;++j) (*beta)[0][j]+=center[i]*(*beta)[i][j];
    Components result;
    result["both.a.total"]=A.target;
    result["both.b.total"]=B.target;
    result["both.c.total"]=C.target;
    for (int j=0;j<5;++j) result["both.gap.total"][j]=A.target[j]-B.target[j];
    auto add=[&](const string& name,const string& block,int j,double value) {
        result[name+block][j]+=value;
        result[name+"total"][j]+=value;
    };
    for (int i=0;i<k;++i) {
        double a=A.gram[0][i]-center[i],b=B.gram[0][i]-center[i],c=C.gram[0][i]-center[i];
        for (int j=0;j<5;++j) {
            double ba=A.beta[i][j],bb=B.beta[i][j],bc=C.beta[i][j],bp=pooled[i][j];
            add("standard.composition.",d.block[i],j,(a-b)*bp);
            add("standard.structure.",d.block[i],j,a*(ba-bp)+b*(bp-bb));
            add("reweighted.composition.",d.block[i],j,(a-c)*ba);
            add("reweighted.structure.",d.block[i],j,b*(bc-bb));
            add("reweighted.composition.","errors",j,c*(ba-bc));
            add("reweighted.structure.","errors",j,(c-b)*bc);
        }
    }
    for (string method:{"standard","reweighted"})
        for (int j=0;j<5;++j)
            check(abs(result[method+".composition.total"][j]+result[method+".structure.total"][j]
                -result["both.gap.total"][j])<1e-8,"No se cumple la identidad de la brecha");
    return result;
}

Components estimate(const Design& d,const Distribution& dist,const V& multiplier,V& beta,
                    map<string,double>* diagnostics=nullptr,double bandwidth=1,bool smooth=false) {
    V w(d.rows.size()),counter(d.rows.size());
    double wa=0,wb=0,wc=0;
    for (size_t i=0;i<d.rows.size();++i) {
        auto& r=d.rows[i];
        w[i]=r.w*multiplier[r.psu];
        if (r.a) wa+=w[i]; else wb+=w[i];
    }
    V eta=logit(d,w,wa+wb,beta);
    for (size_t i=0;i<d.rows.size();++i) if (d.rows[i].a) {
        counter[i]=w[i]*exp(-eta[i]);
        wc+=counter[i];
    }
    Fit A=fit(d,dist,w,wa,true,bandwidth,smooth);
    Fit B=fit(d,dist,w,wb,false,bandwidth,smooth);
    Fit C=fit(d,dist,counter,wc,true,bandwidth,smooth);
    if (diagnostics) {
        auto& info=*diagnostics;
        int i=0;
        for (const Fit* group:{&A,&B,&C}) {
            string side=i==0?"a":i==1?"b":"c";
            string base="sample."+side+".";
            if (i<2) {
                info[base+"n"]=d.count[i];
                info[base+"psus"]=d.units[i].size();
                info[base+"people"]=d.positive[i];
                info[base+"meanPEN"]=group->mean;
                info[base+"zeroPct"]=100*d.zeros[i]/d.total[i];
                info[base+"missingPct"]=info[base+"negativePct"]=0;
                info[base+"p10"]=group->quantile[0];
                info[base+"median"]=group->quantile[1];
                info[base+"p90"]=group->quantile[2];
            }
            for (int j=0;j<3;++j) info["mass."+side+"."+to_string(10+40*j)]=group->mass[j];
            ++i;
        }
        info["pMin"]=1;
        for (size_t j=0;j<w.size();++j) {
            double p=1/(1+exp(-eta[j]));
            info["pMin"]=min(info["pMin"],p);
            info["pMax"]=max(info["pMax"],p);
            if (p<.01 || p>.99) info["tailPct"]+=100*w[j]/(wa+wb);
        }
        info.emplace("tailPct",0.);
        for (int j=1;j<d.base;++j) {
            double a=A.gram[0][j],b=B.gram[0][j],c=C.gram[0][j];
            double sd=sqrt(max(0.,(A.gram[j][j]-a*a+B.gram[j][j]-b*b)/2));
            if (sd<=1e-10) continue;
            info["maxSmdBefore"]=max(info["maxSmdBefore"],abs(a-b)/sd);
            info["maxSmdAfter"]=max(info["maxSmdAfter"],abs(c-b)/sd);
        }
        info["effective"]=C.effective;
        info["weightMax"]=C.largest;
    }
    return decompose(d,A,B,C,wa/(wa+wb));
}

void sensitivity(const Components& main, const vector<Components>& variants,map<string,double>& info) {
    for (int j=1;j<=3;++j) for (string method:{"standard","reweighted"}) {
        string name="sensitivity."+measures[j]+"."+method+".";
        info[name+"composition"]=info[name+"structure"]=0;
        for (auto& [key,values]:main) {
            if (key.find(method+".")!=0) continue;
            for (int i=0;i<3;++i) {
                string stat=name+(i<2?"bandwidth":"smooth");
                double a=values[j],b=variants[i].at(key)[j];
                info[stat]=max(info[stat],abs(a-b));
                if (a*b<0 && min(abs(a),abs(b))>=.02)
                    for (string part:{"composition","structure"})
                        if (key==method+"."+part+".total") info[name+part]=1;
            }
        }
    }
}

int main(int argc,char** argv) {
    try {
        check(argc>=4,"Se requieren semillas, destino y muestra EPEN");
        auto weights=draws(argv[1],true);
        string path=argv[2];
        ofstream f(path+".part");
        f<<"period,region,area,group,metric,n,num,den,estimate,se,lower,upper,flag\n"<<setprecision(17);
        for (string contrast:{"formal","gender","salaried"}) for (string model:{"sector","base"}) {
            string prefix="2025,00,"+model+","+contrast+",";
            Design d(argv[3],contrast,true,model=="sector",false,weights[0].size());
            Distribution dist(d);
            map<string,double> info;
            V beta(d.base);
            auto main=estimate(d,dist,weights[0],beta,&info);
            vector<Components> variants;
            for (double h:{.5,2.,1.}) {
                V start=beta;
                variants.push_back(estimate(d,dist,weights[0],start,nullptr,h,h==1.));
            }
            sensitivity(main,variants,info);
            for (auto& [key,v]:info) f<<prefix<<key<<",1,,,"<<v<<",,,,0\n";
            vector<string> labels;
            for (auto& [key,values]:main)
                for (auto& name:measures) labels.push_back(name+"."+key);
            auto reps=replicate(weights,[&](const V& m,int r) {
                V start=beta;
                Components estimates=r==0 ? main : estimate(d,dist,m,start);
                V output;
                for (auto& [key,v]:estimates) output.insert(output.end(),v.begin(),v.end());
                return output;
            });
            report(f,prefix,labels,reps);
            f.flush();
            cout<<contrast<<", "<<model<<": "<<REPS<<endl;
        }
        f.close();
        check(f && rename((path+".part").c_str(),path.c_str())==0,"Error al guardar brechas");
    } catch(const exception& error) {cerr<<error.what()<<"\n";return 1;}
}
