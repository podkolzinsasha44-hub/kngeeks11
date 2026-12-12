// v1, single-threaded module. One fixed f64 arena per instance, no heap allocations.
const MAX: usize = 32;
const CAP: usize = MAX * 7 + 20 * 1024;
static mut DATA: [f64; CAP] = [0.; CAP];
#[no_mangle]
pub extern "C" fn buffer() -> *mut f64 {
    std::ptr::addr_of_mut!(DATA).cast()
}
fn run(
    data: &mut [f64],
    n: usize,
    m: usize,
    reps: usize,
    mut seed: u32,
    top: usize,
    down: usize,
) -> i32 {
    if n == 0
        || n > MAX
        || m > 1024
        || !(1..=2000).contains(&reps)
        || top > n
        || down > n
        || data.len() < 7 * n + 20 * m
    {
        return 1;
    }
    let (out, rest) = data.split_at_mut(n * 5);
    let (base, rest) = rest.split_at_mut(n * 2);
    let games = &rest[..m * 20];
    if !base.iter().chain(games).all(|x| x.is_finite())
        || games.chunks_exact(20).any(|g| {
            g[..2]
                .iter()
                .any(|&v| v < 0. || v >= n as f64 || v.fract() != 0.)
        })
    {
        return 2;
    }
    out.fill(0.);
    let mut rand = || {
        seed ^= seed << 13;
        seed ^= seed >> 17;
        seed ^= seed << 5;
        seed as f64 / 4294967296.
    };
    let mut p = [0.; MAX];
    let mut d = [0.; MAX];
    for _ in 0..reps {
        for i in 0..n {
            p[i] = base[i * 2];
            d[i] = base[i * 2 + 1] + rand() * 0.5;
        }
        for g in games.chunks_exact(20) {
            let (a, b) = (g[0] as usize, g[1] as usize);
            let x = rand();
            let y = rand();
            let diff = g[2..11].partition_point(|&v| v < x) as i32
                - g[11..20].partition_point(|&v| v < y) as i32;
            d[a] += diff as f64;
            d[b] -= diff as f64;
            match diff.cmp(&0) {
                std::cmp::Ordering::Greater => p[a] += 3.,
                std::cmp::Ordering::Less => p[b] += 3.,
                _ => {
                    p[a] += 1.;
                    p[b] += 1.;
                }
            }
        }
        for i in 0..n {
            let rank = (0..n)
                .filter(|&j| {
                    p[j] > p[i] || (p[j] == p[i] && (d[j] > d[i] || (d[j] == d[i] && j < i)))
                })
                .count();
            let o = &mut out[i * 5..];
            o[0] += f64::from(rank == 0);
            o[1] += f64::from(rank < top);
            o[2] += f64::from(rank >= down);
            o[3] += p[i];
            o[4] += (rank + 1) as f64;
        }
    }
    0
}
#[cfg(target_arch = "wasm32")]
#[no_mangle]
pub extern "C" fn forecast(
    n: usize,
    m: usize,
    reps: usize,
    seed: u32,
    top: usize,
    down: usize,
) -> i32 {
    // No imports or callback re-entry, exclusive synchronous access.
    unsafe {
        run(
            &mut *std::ptr::addr_of_mut!(DATA),
            n,
            m,
            reps,
            seed,
            top,
            down,
        )
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn bounds() {
        let mut x = [0.; 34];
        assert_eq!(run(&mut x, 33, 1, 1, 3, 1, 1), 1);
        x[14] = 2.;
        assert_eq!(run(&mut x, 2, 1, 1, 3, 1, 1), 2);
        x[14] = f64::NAN;
        assert_eq!(run(&mut x, 2, 1, 1, 3, 1, 1), 2);
    }
    #[test]
    fn standings() {
        let mut x = [0.; 14];
        x[10] = 6.;
        assert_eq!(run(&mut x, 2, 0, 4, 42, 1, 1), 0);
        assert_eq!(&x[..10], &[4., 4., 0., 24., 4., 0., 0., 4., 0., 8.]);
    }
}
