/*
 * Diagnósticos de la red AKM. Stata entrega únicamente códigos locales ordenados
 * por trabajador y empresa. El JDK incluido con Stata 17 ejecuta este archivo.
 */
import java.io.BufferedInputStream;
import java.io.DataInputStream;
import java.util.Arrays;
import java.util.Random;
import java.util.stream.IntStream;

public final class Projection {
    private static final int SEED = 24102026, SKETCHES = 384;
    private final int n, workers, firms;
    private final int[] job, begin, pointer, other;
    private final double[] degree, scale, weights, pivot;
    private double bestStayer;

    // MT19937-64, con la misma semilla de cada proyección de la traza.
    static final class MT {
        private final long[] a = new long[312];
        private int i = 312;

        MT(long seed) {
            a[0] = seed;
            for (int j=1; j<312; j++) {
                long x = a[j-1];
                a[j] = 6364136223846793005L * (x ^ (x >>> 62)) + j;
            }
        }

        long next() {
            if (i == 312) {
                for (int j=0; j<312; j++) {
                    long x = (a[j] & 0xffffffff80000000L) | (a[(j+1)%312] & 0x7fffffffL);
                    a[j] = a[(j+156)%312] ^ (x >>> 1) ^ ((x & 1) == 1 ? 0xb5026f5aa96619e9L : 0L);
                }
                i = 0;
            }
            long z = a[i++];
            z ^= (z >>> 29) & 0x5555555555555555L;
            z ^= (z << 17) & 0x71d67fffeda60000L;
            z ^= (z << 37) & 0xfff7eee000000000L;
            return z ^ (z >>> 43);
        }
    }

    Projection(DataInputStream input) throws Exception {
        n = input.readInt();
        job = new int[n];
        int[] starts = new int[n+1];
        int last = 0, max = 0;
        for (int i=0; i<n; i++) {
            int worker = input.readInt(), firm = input.readInt();
            if (worker == last+1) starts[last++] = i;
            if (worker != last || firm < 1) throw new IllegalArgumentException("Orden de la red");
            max = Math.max(max, firm);
            job[i] = firm-1;
        }
        workers = last;
        firms = max;
        starts[workers] = n;
        begin = Arrays.copyOf(starts, workers+1);
        degree = new double[firms];
        scale = new double[firms];

        // Absorber efectos de trabajador. Cada par de empleos distintos aporta 1/T.
        long[] pairs = new long[Math.multiplyExact(n, 3)];
        int used = 0;
        for (int w=0; w<workers; w++) {
            int a = begin[w], b = begin[w+1], t = b-a;
            if (t < 2 || t > 6) throw new IllegalArgumentException("Duración fuera de la ventana");
            if (job[a] == job[b-1]) bestStayer = Math.max(bestStayer, 1.0/t);
            for (int i=a; i<b; i++) {
                int f = job[i];
                scale[f]++;
                for (int j=i+1; j<b; j++) {
                    int g = job[j];
                    if (f == g) continue;
                    if (f > g) throw new IllegalArgumentException("Orden de empresas");
                    degree[f] += 1.0/t;
                    degree[g] += 1.0/t;
                    pairs[used++] = ((long)f*firms + g)*10 + t;
                }
            }
        }
        Arrays.sort(pairs, 0, used);
        pointer = new int[firms+1];
        other = new int[used];
        weights = new double[used];
        int edge = 0;
        for (int i=0; i<used; ) {
            long pair = pairs[i]/10;
            pointer[(int)(pair/firms)+1]++;
            other[edge] = (int)(pair%firms);
            while (i<used && pairs[i]/10 == pair) weights[edge] += 1.0/(pairs[i++]%10);
            edge++;
        }
        pivot = degree.clone();
        for (int f=0; f<firms; f++) {
            pointer[f+1] += pointer[f];
            pivot[f] = Math.max(pivot[f], .05*degree[f]);
            if (pivot[f] <= 0) throw new IllegalStateException("Empresa aislada");
            for (int e=pointer[f]; e<pointer[f+1]; e++) pivot[other[e]] -= weights[e]*weights[e]/pivot[f];
        }
    }

    static double dot(double[] a, double[] b) {
        double sum = 0;
        for (int j=0; j<a.length; j++) sum += a[j]*b[j];
        return sum;
    }

    // Imponer media ponderada cero. El Laplaciano se guarda en forma dispersa.
    void apply(double[] x, double[] y) {
        double shift = dot(scale, x)/n;
        for (int f=0; f<firms; f++) y[f] = degree[f]*x[f] + shift*scale[f];
        for (int f=0; f<firms; f++) {
            for (int e=pointer[f]; e<pointer[f+1]; e++) {
                y[f] -= weights[e]*x[other[e]];
                y[other[e]] -= weights[e]*x[f];
            }
        }
    }

    double[] solve(double[] rhs) {
        double initial = dot(rhs, rhs), previous = 1;
        double[] x = new double[firms], direction = new double[firms], z = new double[firms];
        if (initial == 0) return x;
        double[] r = rhs.clone();
        for (int k=0; k<2000; k++) {
            System.arraycopy(r, 0, z, 0, firms);
            for (int f=0; f<firms; f++) {
                z[f] /= pivot[f];
                for (int e=pointer[f]; e<pointer[f+1]; e++) z[other[e]] += weights[e]*z[f];
            }
            for (int f=firms-1; f>=0; f--) {
                double sum = 0;
                for (int e=pointer[f]; e<pointer[f+1]; e++) sum += weights[e]*z[other[e]];
                z[f] += sum/pivot[f];
            }
            double current = dot(z,r);
            for (int f=0; f<firms; f++) direction[f] = z[f] + direction[f]*(current/previous);
            apply(direction, z);
            double step = current / dot(direction,z);
            for (int f=0; f<firms; f++) {
                x[f] += step*direction[f];
                r[f] -= step*z[f];
            }
            if (dot(r,r) < 1e-20*initial) {
                apply(x,z);
                for (int f=0; f<firms; f++) z[f] -= rhs[f];
                if (dot(z,z) < 1e-16*initial) return x;
                break;
            }
            previous = current;
        }
        throw new IllegalStateException("El sistema de la red no convergió");
    }

    double trace(int draw) {
        MT rng = new MT(SEED + draw);
        double[] b = new double[firms];
        double mean = 0;
        for (int f=0; f<firms; f++) {
            b[f] = Math.sqrt(scale[f])*((rng.next() & 1) == 0 ? -1 : 1);
            mean += b[f];
        }
        mean /= n;
        for (int f=0; f<firms; f++) b[f] -= scale[f]*mean;
        return dot(b,solve(b));
    }

    // La proyección aleatoria solo selecciona candidatos. El valor final del
    // apalancamiento se calcula resolviendo el sistema para cada candidato.
    void screen(Random rng, double[] total) {
        double[] z = new double[n], b = new double[firms];
        for (int w=0; w<workers; w++) {
            int a=begin[w], end=begin[w+1];
            if (job[a] == job[end-1]) continue;
            double mean = 0;
            for (int i=a; i<end; i++) mean += (z[i] = rng.nextGaussian());
            mean /= end-a;
            for (int i=a; i<end; i++) b[job[i]] += z[i] -= mean;
        }
        double[] x = solve(b);
        for (int w=0; w<workers; w++) {
            int a=begin[w], end=begin[w+1];
            if (job[a] == job[end-1]) continue;
            double mean = 0;
            for (int i=a; i<end; i++) mean += x[job[i]];
            mean /= end-a;
            for (int i=a; i<end; i++) {
                double value = z[i] + mean - x[job[i]];
                total[i] += value*value;
            }
        }
    }

    double leverage(int i) {
        int p = Arrays.binarySearch(begin, i);
        int w = p >= 0 ? p : -p-2;
        double share = 1.0/(begin[w+1]-begin[w]);
        double[] b = new double[firms];
        b[job[i]] = 1;
        for (int j=begin[w]; j<begin[w+1]; j++) b[job[j]] -= share;
        return share + dot(b,solve(b));
    }

    double maximum(int traces) {
        int threads = 6;
        double[][] sums = new double[threads][n];
        IntStream.range(0,threads).parallel().forEach(k -> {
            for (int j=k; j<SKETCHES; j+=threads) screen(new Random(SEED+traces+j),sums[k]);
        });
        double[] score = sums[0];
        int winner = -1;
        for (int i=0; i<n; i++) {
            for (int k=1; k<threads; k++) score[i] += sums[k][i];
            score[i] /= SKETCHES;
            if (score[i] > 0 && (winner<0 || score[i] < score[winner])) winner = i;
        }
        double margin = 1;
        while (.5*SKETCHES*(margin-1-Math.log(margin)) < Math.log(1e10)) margin += .001;
        double best = Math.max(bestStayer, leverage(winner));
        final double limit = margin*(1-best+1e-9);
        return Math.max(best, IntStream.range(0,n).parallel()
                .filter(i -> score[i]>0 && score[i]<=limit)
                .mapToDouble(this::leverage).max().orElse(0));
    }

    public static void main(String[] args) throws Exception {
        int traces = Integer.parseInt(args[0]);
        Projection panel = new Projection(new DataInputStream(new BufferedInputStream(System.in)));
        double[] values = IntStream.range(0,traces).parallel().mapToDouble(panel::trace).toArray();
        double mean = Arrays.stream(values).average().getAsDouble();
        double ss = 0;
        for (double x : values) ss += (x-mean)*(x-mean);
        System.out.println(mean+" "+Math.sqrt(ss/traces/(traces-1))+" "+panel.maximum(traces));
    }
}
