# Cada par define una cohorte. En el ajuste conjunto la unidad es la persona-par.
stopifnot(getNamespaceVersion("cdid") == "1.4.0.0")
options(digits = 16)
args <- commandArgs(trailingOnly = TRUE)
folder <- file.path(args[1], "workerEvents")
first <- as.integer(args[2])
last <- as.integer(args[3])
stopifnot(2008 <= first, first <= last, last <= 2025)
ipc <- read.csv("replication/reference/ipc.csv")
price <- setNames(ipc$lima, (ipc$year - 1960) * 12 + ipc$month - 1)
factor_lima <- price[["791"]] / price # soles de diciembre de 2025

read_pair <- function(survey, year) {
  path <- file.path(folder, sprintf("%s_%d.csv", survey, year))
  d <- read.csv(path, colClasses = c(id_o = "character", id_d = "character", psu = "character"))
  stopifnot(!anyDuplicated(d$id_o), !anyDuplicated(d$id_d), all(d$peso > 0),
            !anyNA(d[c("id_o", "id_d", "peso", "he_upm", "psu")]), all(nzchar(d$psu)))
  d$year <- year
  for (wave in c("o", "d")) {
    k <- paste0("ingreso_", wave)
    month <- d[[paste0("mes_ref_", wave)]]
    deflator <- factor_lima[as.character(month)]
    stopifnot(all(is.finite(deflator)))
    d[[k]] <- d[[k]] * deflator
  }
  d[order(d$id_o, method = "radix"), ]
}

# Enlazar por las llaves de la entrevista común. No identificar personas por
# posición, por el código de otra ola ni por pertenencia al mismo hogar.
interviews <- function(pairs, year) {
  d <- pairs[[as.character(year)]]
  left <- d$id_o
  right <- d$id_d
  fields <- c("ingreso", "estado", "formal")
  visit <- function(data, side, pos) {
    values <- setNames(lapply(fields, function(k) data[[paste0(k, "_", side)]][pos]), fields)
    values$linked <- !is.na(pos)
    values
  }
  central <- seq_len(nrow(d))
  visits <- list("-1" = visit(d, "o", central), "0" = visit(d, "d", central))
  for (j in 1:2) {
    prev <- pairs[[as.character(year - j)]]
    if (!is.null(prev)) {
      pos <- match(left, prev$id_d)
      left <- prev$id_o[pos]
      visits[[as.character(-1-j)]] <- visit(prev, "o", pos)
    }
    following <- pairs[[as.character(year + j)]]
    if (!is.null(following)) {
      pos <- match(right, following$id_o)
      right <- following$id_d[pos]
      visits[[as.character(j)]] <- visit(following, "d", pos)
    }
  }
  visits <- visits[order(as.integer(names(visits)))]
  fields <- c(fields, "linked")
  setNames(lapply(fields, function(k) do.call(cbind, lapply(visits, `[[`, k))), fields)
}

groups <- function(status, formal) {
  list(informal = formal %in% 0, formal = formal %in% 1, wage = status %in% 1:2,
       independent = status %in% 3, wageInformal = status %in% 2, wageFormal = status %in% 1)
}
flows <- rbind(c("informal", "formal"), c("wage", "independent"),
               c("wageInformal", "wageFormal"), c("wageInformal", "independent"))
flows <- rbind(flows, flows[, 2:1])

supported <- function(w, psu) {
  length(w) >= 100 && length(unique(psu)) >= 30 && sum(w)^2 >= 50 * sum(w^2)
}

# Desocupados e inactivos están fuera del origen. Una visita o clasificación
# ausente no se convierte en 0.
in_origin <- function(a, status, formal) {
  if (a %in% c("informal", "formal")) {
    value <- formal == as.integer(a == "formal")
    value[status %in% 5:6] <- FALSE
    return(value)
  }
  codes <- switch(a, wage = 1:2, independent = 3, wageInformal = 2, wageFormal = 1)
  value <- status %in% codes
  value[is.na(status)] <- NA
  value
}

origin_shares <- function(waves, ok, a, mover, w, psu, years, year, group) {
  status <- waves$estado[ok, , drop = FALSE]
  formal <- waves$formal[ok, , drop = FALSE]
  times <- as.integer(colnames(status))
  arm <- function(v, take, name, t) {
    j <- take & !is.na(v)
    z <- v[j]
    wt <- w[j]
    cluster <- psu[j]
    fixed <- t %in% -1:0
    if (!supported(wt, cluster) || (!fixed && min(sum(z), sum(!z)) < 5)) return(NULL)
    if (fixed) stopifnot(all(z == (t == -1 || name == "stayers")))
    if (year == "pooled") {
      eligible <- unique(years)
      expected <- if (name == "followup") eligible[eligible <= max(eligible)-2] else
        eligible[eligible+1+t >= min(eligible) & eligible+t <= max(eligible)]
      stopifnot(setequal(years[j], expected))
    }
    # Media ponderada en porcentaje y error linealizado por UPM de origen.
    p <- if (fixed) 100 * z[1] else weighted.mean(100 * z, wt)
    scores <- rowsum(wt * (100 * z - p) / sum(wt), cluster, reorder = FALSE)
    se <- sqrt(sum(scores^2))
    radius <- qnorm(.975) * se
    data.frame(period = year, region = "00", area = "total", group = group,
               metric = paste0(name, "_", t), n = length(z), num = sum(z), den = nrow(scores),
               estimate = p, se = se, lower = max(0, p - radius), upper = min(100, p + radius), flag = 0)
  }
  indicator <- matrix(NA_real_, nrow(status), ncol(status), dimnames = dimnames(status))
  rows <- vector("list", length(times))
  # El hecho usa las mismas cohortes en 0, +1 y +2, sin exigir observar
  # a cada persona en el futuro para incluirla en la muestra inicial.
  follow <- year == "pooled" && group == "enaho:informal:formal"
  if (follow) initial <- mover & years <= max(years)-2
  for (i in seq_along(times)) {
    v <- in_origin(a, status[, i], formal[, i])
    m <- arm(v, mover, "movers", times[i])
    s <- arm(v, !mover, "stayers", times[i])
    if (!is.null(m) && !is.null(s)) {
      indicator[, i] <- as.numeric(v)
      rows[[i]] <- rbind(m, s)
      if (follow && times[i] >= 0) {
        point <- arm(v, initial, "followup", times[i])
        linked <- waves$linked[ok, i][initial]
        stopifnot(!is.null(point), !anyNA(linked), all(is.na(v[initial]) | linked == 1))
        # num cuenta entrevistas enlazadas. n exige además situación conocida.
        point$num <- sum(linked)
        rows[[i]] <- rbind(rows[[i]], point)
      }
    }
  }
  list(shares = do.call(rbind, rows), indicator = indicator[, lengths(rows) > 0, drop = FALSE])
}

estimate <- function(d, waves, a, move, stay, year, group) {
  # El grupo queda fijo aunque la persona vuelva a cambiar en un año posterior.
  x <- waves$ingreso
  ok <- (move | stay) & is.finite(x[, "-1"]) & is.finite(x[, "0"])
  x <- x[ok, , drop = FALSE]
  mover <- move[ok]
  w <- d$peso[ok]
  psu <- d$he_upm[ok]
  observed <- is.finite(x)
  pooled <- year == "pooled"
  if (pooled) {
    # Igual masa por par y grupo en las fechas centrales. Los pesos relativos
    # de la encuesta se conservan y quedan fijos en las visitas adicionales.
    origin <- d$year[ok]
    w <- w / ave(w, origin, mover, FUN = sum) * mean(table(origin, mover))
    # he_upm se renumera cada año. Mantener juntas las visitas de la misma UPM.
    psu <- match(d$psu[ok], unique(d$psu[ok]))
    # Comprobar que cada par con cobertura de calendario aporta ambos grupos.
    for (t in as.integer(colnames(x))) {
      eligible <- unique(d$year)
      eligible <- eligible[eligible + 1 + t >= min(eligible) & eligible + t <= max(eligible)]
      v <- observed[, as.character(t)]
      stopifnot(setequal(origin[v & mover], eligible), setequal(origin[v & !mover], eligible))
    }
  }
  usable <- apply(observed, 2, function(v) {
    a <- mover & v
    b <- !mover & v
    supported(w[a], psu[a]) && supported(w[b], psu[b])
  })
  if (!usable["0"]) return(NULL)
  origin <- origin_shares(waves, ok, a, mover, w, psu, d$year[ok], year, group)
  earnings <- event_fit(x[, usable, drop = FALSE], mover, w, psu, year, group, "earnings")
  gap <- event_fit(origin$indicator, mover, w, psu, year, group, "gap")
  rbind(earnings, origin$shares, gap)
}

event_fit <- function(x, mover, w, psu, year, group, outcome) {
  pooled <- year == "pooled"
  times <- as.integer(colnames(x))
  binary <- outcome == "gap"
  # Con solo dos entrevistas, los dos valores binarios son deterministas.
  fixed_only <- binary && length(times) == 2
  # cdid reserva 0 para quienes permanecen. En el panel alineado, 4 representa
  # la segunda entrevista de cada par y deja fechas positivas desde t = -3.
  t0 <- if (pooled) 4 else year + 1
  panel <- data.frame(id = rep(seq_along(w), length(times)),
                      date = rep(t0 + times, each = length(w)),
                      cohort = ifelse(mover, t0, 0), weight = w, cluster = psu,
                      outcome = as.vector(x))
  fit <- cdid::att_gt(yname = "outcome", tname = "date", idname = "id", gname = "cohort",
                      data = panel, mode = "chained", est_method = "ipw",
                      weightsname = "weight", clustervars = "cluster",
                      compute_inffunc = !fixed_only,
                      control = if (pooled) list(numeric_workspace_bytes = 4 * 1024^3) else NULL,
                      base_period = "universal", bstrap = FALSE, cband = FALSE)
  if (fixed_only) {
    stopifnot(all(fit$t - fit$group == times), max(abs(fit$att - c(0, -1))) < 1e-8)
    result <- data.frame(available = TRUE, event.time = times, estimate = fit$att,
                         std.error = 0, conf.low = fit$att, conf.high = fit$att)
  } else {
    result <- cdid::tidy(cdid::aggte(fit, type = "dynamic"))
  }
  stopifnot(all(result$available), identical(as.integer(result$event.time), times),
            all(is.finite(result$estimate)), all(is.finite(result$std.error)),
            result$estimate[times == -1] == 0)
  if (length(times) == 2) {
    change <- x[, "0"] - x[, "-1"]
    check <- weighted.mean(change[mover], w[mover]) - weighted.mean(change[!mover], w[!mover])
    stopifnot(abs(check - result$estimate[times == 0]) < 1e-6)
  }
  if (binary) {
    fixed <- times %in% -1:0
    stopifnot(max(abs(result$estimate[fixed] - c(0, -1))) < 1e-8,
              all(result$std.error[fixed] < 1e-8), all(result$std.error[!fixed] > 0))
    # Expresar en puntos porcentuales. Eliminar residuos de redondeo en −1 y 0.
    for (k in c("estimate", "std.error", "conf.low", "conf.high")) {
      result[[k]] <- 100 * result[[k]]
      result[[k]][fixed] <- if (k == "std.error") 0 else c(0, -100)
    }
  }
  data.frame(period = year, region = "00", area = "total", group = group,
             metric = paste0(outcome, "_", times),
             n = colSums(is.finite(x[mover, , drop = FALSE])),
             num = colSums(is.finite(x[!mover, , drop = FALSE])),
             den = apply(x, 2, function(v) length(unique(psu[is.finite(v)]))),
             estimate = result$estimate, se = result$std.error,
             lower = result$conf.low, upper = result$conf.high, flag = 0, row.names = NULL)
}

estimate_flows <- function(survey, year, d, waves) {
  message(survey, " ", year)
  start <- groups(d$estado_o, d$formal_o)
  end <- groups(d$estado_d, d$formal_d)
  lapply(seq_len(nrow(flows)), function(j) {
    a <- flows[j, 1]
    b <- flows[j, 2]
    estimate(d, waves, a, start[[a]] & end[[b]], start[[a]] & end[[a]],
             year, paste(survey, a, b, sep = ":"))
  })
}

rows <- list()
for (survey in c("enaho", "epen")) {
  origin <- if (survey == "enaho") 2007 else 2022
  if (last <= origin) next
  years <- max(origin, first-1):(last-1)
  links <- if (survey == "enaho") max(origin, first-3):min(2024, last+1) else years
  pairs <- setNames(lapply(links, function(y) read_pair(survey, y)), links)
  windows <- list()
  for (year in years) {
    key <- as.character(year)
    # La EPEN no ofrece una tercera observación a doce meses del mismo enlace.
    windows[[key]] <- interviews(if (survey == "enaho") pairs else pairs[key], year)
    rows <- c(rows, estimate_flows(survey, year, pairs[[key]], windows[[key]]))
  }
  # No etiquetar como conjunto de todos los pares una ejecución parcial.
  if (min(years) == origin && max(years) == 2024) {
    times <- as.character(if (survey == "enaho") -3:2 else -1:0)
    align <- function(x) {
      panel <- matrix(NA_real_, nrow(x), length(times), dimnames = list(NULL, times))
      panel[, colnames(x)] <- x
      panel
    }
    fields <- names(windows[[1]])
    aligned <- setNames(lapply(fields, function(k) {
      do.call(rbind, lapply(windows, function(window) align(window[[k]])))
    }), fields)
    rows <- c(rows, estimate_flows(survey, "pooled", do.call(rbind, pairs), aligned))
  }
}
table <- do.call(rbind, rows)
stopifnot(nrow(table) > 0, !anyNA(table), !anyDuplicated(table[1:5]))
write.csv(table, file.path(folder, "results.csv"), row.names = FALSE, quote = FALSE)
