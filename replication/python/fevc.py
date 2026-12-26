"""Interfaz de Python para el motor estadístico Rust de fevc 0.6.0.

Las estructuras siguen la interfaz C publicada por Johannes Schmieder.
https://github.com/johannes-schmieder/fevc/blob/v0.6.0/rust/crates/vckss-plugin/src/ffi_engine.rs
El motor recibe únicamente identificadores locales, efectos anuales y el logaritmo del pago.
"""
import ctypes as C
import hashlib
import os
from pathlib import Path
import platform
from urllib.request import urlopen

import numpy as np

from common import WORK, require


HASHES = {
    "Windows": ("windows_x64", "e27fd9ad34b7484423f5178563aed36385a5619d4f52a5b66c5e70f080c309a5"),
    "Linux": ("linux_x64", "0b9b150f10b15df5cf63b3dea9b66b84dcc9b8f0747059daacc40d430a6b9dc2"),
    "Darwin": ("macos", "c892c6e29f231e9b36b90fdd5826c4775e23873f9a8a9b83df61e984989416bf"),
}


def load():
    suffix, expected = HASHES[platform.system()]
    name = "fevc_rust_" + suffix + ".plugin"
    path = Path(os.environ.get("YARPUY_FEVC", WORK / name)).resolve()
    if not path.exists() and not os.environ.get("YARPUY_FEVC"):
        url = "https://raw.githubusercontent.com/johannes-schmieder/fevc/v0.6.0/fevc/" + name
        with urlopen(url, timeout=120) as response:
            payload = response.read()
        require(hashlib.sha256(payload).hexdigest() == expected, "Descarga de fevc no reconocida")
        path.write_bytes(payload)
    require(hashlib.sha256(path.read_bytes()).hexdigest() == expected, "Revise la versión del motor fevc")
    return C.CDLL(str(path))


class Prepare(C.Structure):
    _fields_ = [
        ("abi_version", C.c_uint32),
        ("struct_size", C.c_uint32),
        ("rows", C.c_uint64),
        ("cleanup_abandoned", C.c_uint32),
        ("reserved", C.c_uint32),
        ("memory_limit_bytes", C.c_uint64),
        ("caller_copy_bytes", C.c_uint64),
        ("deletion_mode", C.c_uint32),
        ("controls_count", C.c_uint32),
        ("reserved_2", C.c_uint64),
    ]


class Columns(C.Structure):
    _fields_ = [
        ("struct_size", C.c_uint32),
        ("reserved", C.c_uint32),
        ("rows", C.c_uint64),
        ("worker", C.c_void_p),
        ("firm", C.c_void_p),
        ("deletion", C.c_void_p),
        ("outcome", C.c_void_p),
        ("frequency", C.c_void_p),
        ("target_weight", C.c_void_p),
        ("controls", C.c_void_p),
        ("controls_count", C.c_uint32),
        ("reserved_2", C.c_uint32),
    ]


class PrepareInterrupt(Prepare):
    """VckssEnginePrepareRequestInterruptV3. Las opciones V4 amplían el prefijo V3."""
    _fields_ = [
        ("implicit_match", C.c_uint32),
        ("reserved_3", C.c_uint32),
        ("interrupt_poll", C.c_void_p),
        ("interrupt_context", C.c_void_p),
        ("checkpoint_interval", C.c_uint32),
        ("reserved_4", C.c_uint32),
    ]


class ColumnsV3(Columns):
    _fields_ = [
        ("probe_order", C.c_void_p),
        ("probeorder_supplied", C.c_uint32),
        ("reserved_3", C.c_uint32),
    ]


class MemoryPolicy(C.Structure):
    """VckssMemoryPolicyV1, según memory_api.rs de fevc 0.6.0."""
    _fields_ = [
        ("struct_size", C.c_uint32),
        ("schema_version", C.c_uint32),
        ("budget_present", C.c_uint32),
        ("check_mode", C.c_uint32),
        ("budget_bytes", C.c_uint64),
    ]


class Stayers(C.Structure):
    _fields_ = [
        ("abi_version", C.c_uint32),
        ("struct_size", C.c_uint32),
        ("rows", C.c_uint64),
        ("controls_count", C.c_uint32),
        ("reserved", C.c_uint32),
        ("caller_copy_bytes", C.c_uint64),
    ]


class StayerColumns(C.Structure):
    _fields_ = [
        ("struct_size", C.c_uint32),
        ("reserved", C.c_uint32),
        ("rows", C.c_uint64),
        ("firm", C.c_void_p),
        ("worker", C.c_void_p),
        ("outcome", C.c_void_p),
        ("frequency", C.c_void_p),
        ("target_weight", C.c_void_p),
        ("controls", C.c_void_p),
        ("controls_count", C.c_uint32),
        ("reserved_2", C.c_uint32),
    ]


class Solve(C.Structure):
    _fields_ = [
        ("abi_version", C.c_uint32),
        ("struct_size", C.c_uint32),
        ("seed", C.c_uint64),
        ("probes", C.c_uint32),
        ("leverage_batch_width", C.c_uint32),
        ("target_batch_width", C.c_uint32),
        ("deletion_mode", C.c_uint32),
        ("rng_contract", C.c_uint32),
        ("solver_route", C.c_uint32),
        ("allow_automatic_cmg_setup_fallback", C.c_uint32),
        ("exact_dimension_limit", C.c_uint64),
        ("cmg_minimum_dimension", C.c_uint64),
        ("pcg_tolerance", C.c_double),
        ("maximum_iterations", C.c_uint32),
        ("residual_replacement_interval", C.c_uint32),
        ("rank_tolerance", C.c_double),
        ("block_tolerance", C.c_double),
        ("cmg_terminal_vertices", C.c_uint64),
        ("cmg_dense_vertex_cap", C.c_uint64),
        ("cmg_maximum_levels", C.c_uint64),
        ("cmg_aggregate_cap", C.c_uint64),
        ("cmg_minimum_reduction", C.c_double),
        ("cmg_jacobi_weight", C.c_double),
        ("cmg_pre_sweeps", C.c_uint32),
        ("cmg_post_sweeps", C.c_uint32),
        ("cmg_maximum_edge_complexity", C.c_double),
        ("cmg_maximum_vertex_complexity", C.c_double),
        ("cmg_memory_limit_bytes", C.c_uint64),
        ("algorithm", C.c_uint32),
        ("nuisance_mode", C.c_uint32),
        ("exact_estimator_limit", C.c_uint64),
        ("blocksize_limit", C.c_uint64),
        ("engine", C.c_uint32),
        ("batch_mode", C.c_uint32),
        ("stayers_mode", C.c_uint32),
        ("target_weight_mode", C.c_uint32),
        ("deletion_unit_source", C.c_uint32),
        ("probeorder_supplied", C.c_uint32),
        ("wallseconds_supplied", C.c_uint32),
        ("capability_schema", C.c_uint32),
        ("capability_profile", C.c_uint32),
        ("frequency_use", C.c_uint32),
        ("physical_limit", C.c_uint64),
        ("request_signature", C.c_uint64),
        ("reserved_3", C.c_uint64),
        ("leverage_batch_mode", C.c_uint32),
        ("target_batch_mode", C.c_uint32),
        ("wallseconds", C.c_double),
        ("reserved_4", C.c_uint64),
        ("threads", C.c_uint32),
        ("tolerance_supplied", C.c_uint32),
        ("full_cmg_v2", C.c_uint32),
        ("reserved_5", C.c_uint32),
    ]


class Vector(C.Structure):
    _fields_ = [
        ("worker", C.c_double),
        ("firm", C.c_double),
        ("covariance", C.c_double),
        ("total", C.c_double),
    ]


class Result(C.Structure):
    _fields_ = [
        ("struct_size", C.c_uint32),
        ("reserved", C.c_uint32),
        ("generation", C.c_uint64),
        ("plugin", Vector),
        ("correction", Vector),
        ("corrected", Vector),
        ("numerical_mcse", Vector),
    ]


class Capability(C.Structure):
    _fields_ = [
        ("abi_version", C.c_uint32),
        ("struct_size", C.c_uint32),
        ("request_schema", C.c_uint32),
        ("algorithm", C.c_uint32),
        ("deletion_mode", C.c_uint32),
        ("nuisance_mode", C.c_uint32),
        ("solver_route", C.c_uint32),
        ("rng_contract", C.c_uint32),
        ("controls_count", C.c_uint32),
        ("frequency_use", C.c_uint32),
        ("reserved", C.c_uint64),
        ("engine", C.c_uint32),
        ("batch_mode", C.c_uint32),
        ("stayers_mode", C.c_uint32),
        ("target_weight_mode", C.c_uint32),
        ("deletion_unit_source", C.c_uint32),
        ("probeorder_supplied", C.c_uint32),
        ("wallseconds_supplied", C.c_uint32),
        ("reserved_2", C.c_uint32),
        ("physical_limit", C.c_uint64),
        ("leverage_batch_mode", C.c_uint32),
        ("target_batch_mode", C.c_uint32),
        ("allow_automatic_cmg_setup_fallback", C.c_uint32),
        ("reserved_3", C.c_uint32),
        ("wallseconds", C.c_double),
        ("reserved_4", C.c_uint64),
    ]


class Receipt(C.Structure):
    _fields_ = [
        ("struct_size", C.c_uint32),
        ("abi_version", C.c_uint32),
        ("request_schema", C.c_uint32),
        ("supported", C.c_uint32),
        ("reason_code", C.c_uint32),
        ("profile_code", C.c_uint32),
        ("algorithm", C.c_uint32),
        ("deletion_mode", C.c_uint32),
        ("nuisance_mode", C.c_uint32),
        ("solver_route", C.c_uint32),
        ("rng_contract", C.c_uint32),
        ("controls_count", C.c_uint32),
        ("frequency_use", C.c_uint32),
        ("reserved", C.c_uint32),
        ("request_signature", C.c_uint64),
        ("engine", C.c_uint32),
        ("batch_mode", C.c_uint32),
        ("stayers_mode", C.c_uint32),
        ("target_weight_mode", C.c_uint32),
        ("deletion_unit_source", C.c_uint32),
        ("probeorder_supplied", C.c_uint32),
        ("wallseconds_supplied", C.c_uint32),
        ("reserved_2", C.c_uint32),
        ("physical_limit", C.c_uint64),
        ("leverage_batch_mode", C.c_uint32),
        ("target_batch_mode", C.c_uint32),
        ("allow_automatic_cmg_setup_fallback", C.c_uint32),
        ("reserved_3", C.c_uint32),
        ("wallseconds", C.c_double),
        ("algorithm_resolution_deferred", C.c_uint32),
        ("engine_resolution_deferred", C.c_uint32),
        ("route_resolution_deferred", C.c_uint32),
        ("leverage_batch_resolution_deferred", C.c_uint32),
        ("target_batch_resolution_deferred", C.c_uint32),
        ("wall_advisory_only", C.c_uint32),
        ("reserved_4", C.c_uint64),
    ]


def check_capability(lib, solve, controls):
    request = Capability()
    for name, _ in request._fields_:
        if hasattr(solve, name):
            setattr(request, name, getattr(solve, name))
    request.struct_size = C.sizeof(request)
    request.request_schema = solve.capability_schema
    request.controls_count = controls
    receipt = Receipt()
    rc = lib.vckss_rust_backend_request_capability_v3(C.byref(request), C.byref(receipt),
                                                       C.sizeof(receipt))
    require(rc == 0 and receipt.supported, f"Solicitud no admitida por fevc: {receipt.reason_code}")
    solve.capability_profile = receipt.profile_code
    solve.request_signature = receipt.request_signature


class SolveV4(C.Structure):
    _fields_ = Solve._fields_[:-4]


class Numerical(C.Structure):
    _fields_ = [
        ("abi_version", C.c_uint32),
        ("struct_size", C.c_uint32),
        ("schema_version", C.c_uint32),
        ("threads", C.c_uint32),
        ("tolerance_supplied", C.c_uint32),
        ("projection_requested", C.c_uint32),
        ("component_requested", C.c_uint32),
        ("reserved", C.c_uint32),
        ("controls_count", C.c_uint32),
        ("reserved_2", C.c_uint32),
        ("point", SolveV4),
        ("execution_mode", C.c_uint32),
        ("component_batch_mode", C.c_uint32),
        ("full_cmg", C.c_uint32),
        ("reserved_3", C.c_uint32),
    ]


class NumericalResult(C.Structure):
    _fields_ = [
        ("struct_size", C.c_uint32),
        ("schema_version", C.c_uint32),
        ("generation", C.c_uint64),
        ("status", C.c_uint32),
        ("engine", C.c_uint32),
        ("leverage_probes", C.c_uint32),
        ("target_probes", C.c_uint32),
        ("target_fold_a", C.c_uint32),
        ("target_fold_b", C.c_uint32),
        ("certified_replay_rhs", C.c_uint64),
        ("executed_replay_rhs", C.c_uint64),
        ("attempted_replay_rhs", C.c_uint64),
        ("replay_generator_words", C.c_uint64),
        ("allocation_bound_bytes", C.c_uint64),
        ("failed_replay_probe", C.c_uint32),
        ("replay_error_code", C.c_uint32),
        ("psd_adjustment", C.c_double),
        ("minimum_constrained", C.c_double),
        ("minimum_residual_margin", C.c_double),
        ("maximum_sensitivity_ratio", C.c_double),
        ("score_means", C.c_double * 6),
        ("conditional", C.c_double * 9),
        ("leverage", C.c_double * 9),
        ("raw", C.c_double * 9),
        ("usable", C.c_double * 9),
        ("mcse", C.c_double * 4),
        ("point_rhs", C.c_uint64),
        ("maximum_point_complete_residual", C.c_double),
        ("maximum_replay_complete_residual", C.c_double),
    ]


def call(lib, name, *args):
    function = getattr(lib, "vckss_rust_engine_" + name)
    if function(*args):
        message = lib.vckss_rust_engine_last_error
        message.restype = C.c_char_p
        raise RuntimeError(f"fevc {name}: {message().decode('utf8', errors='replace')}")


def sample(w, f, y, year, mask):
    """Preparar columnas contiguas en el orden cronológico del panel."""
    workers = np.ascontiguousarray(w[mask] + 1, dtype="float64")
    firms = np.ascontiguousarray(f[mask] + 1, dtype="float64")
    wages = np.ascontiguousarray(y[mask], dtype="float64")
    ones = np.ones(len(wages))
    controls = np.ascontiguousarray([year[mask] == t for t in range(1, int(year.max()) + 1)], dtype="float64")
    pointers = np.array([v.ctypes.data for v in controls], dtype=np.uintp)
    # Mantener vivas las matrices mientras el motor copia los datos.
    return workers, firms, wages, ones, controls, pointers


def kss(w, f, y, year):
    lib = load()
    # Tratar cada par de un móvil como un bloque, incluso al regresar a una empresa.
    link = w.astype("int64") * (int(f.max()) + 1) + f
    distinct = np.unique(link)
    moving = (np.bincount(distinct // (int(f.max()) + 1)) > 1)[w]
    deletion = np.searchsorted(distinct, link[moving]).astype("float64") + 1
    worker, firm, outcome, ones, controls, pointers = sample(w, f, y, year, moving)
    # La interfaz de memoria de fevc mide el uso durante la preparación. La
    # antigua prepare_v3 aplicaba otra previsión a las redes grandes.
    req = PrepareInterrupt()
    call(lib, "default_prepare_request_interrupt_v3", C.byref(req), C.sizeof(req))
    req.rows = len(worker)
    req.controls_count = len(controls)
    req.caller_copy_bytes = (6 + len(controls)) * 8 * len(worker)
    req.memory_limit_bytes = (9 if year.max() == 1 else 32) * 1024**3
    # Esquema 1, presupuesto explícito y control estricto (memorycheck(error)).
    policy = MemoryPolicy(C.sizeof(MemoryPolicy), 1, 1, 1, req.memory_limit_bytes)
    cols = ColumnsV3(C.sizeof(ColumnsV3), 0, len(worker), worker.ctypes.data, firm.ctypes.data,
                     deletion.ctypes.data, outcome.ctypes.data, ones.ctypes.data, ones.ctypes.data,
                     pointers.ctypes.data, len(controls), 0)
    handle = C.c_uint64()
    call(lib, "prepare_memory_interrupt_v1", C.byref(req), C.byref(cols), C.byref(policy),
         C.byref(handle), C.sizeof(handle))
    try:
        # Los permanentes contribuyen con observaciones individuales.
        worker, firm, outcome, ones, controls, pointers = sample(w, f, y, year, ~moving)
        if len(worker):
            worker = np.unique(worker, return_inverse=True)[1].astype("float64") + 1
            stay = Stayers(req.abi_version, C.sizeof(Stayers), len(worker), len(controls), 0,
                           (5 + len(controls)) * 8 * len(worker))
            columns = StayerColumns(C.sizeof(StayerColumns), 0, len(worker), firm.ctypes.data,
                                    worker.ctypes.data, outcome.ctypes.data, ones.ctypes.data,
                                    ones.ctypes.data, pointers.ctypes.data, len(controls), 0)
            call(lib, "augment_stayers_v1", handle, C.byref(stay), C.byref(columns))

        call(lib, "centering_v1", handle, 1)  # centering(mean)
        solve = Solve()
        call(lib, "default_solve_request_v5", C.byref(solve), C.sizeof(solve))
        solve.seed = 24102026
        solve.probes = 200
        solve.threads = 12
        solve.algorithm = 2  # JLA
        solve.nuisance_mode = 2  # efecto de año fijo
        solve.stayers_mode = 2 if len(worker) else 1
        # Como en Stata, fevc elige el precondicionador y el tamaño de lote.
        solve.solver_route = 0
        solve.allow_automatic_cmg_setup_fallback = 1
        solve.full_cmg_v2 = 1
        solve.batch_mode = solve.leverage_batch_mode = solve.target_batch_mode = 0
        solve.leverage_batch_width = solve.target_batch_width = 0
        check_capability(lib, solve, len(controls))
        request = Numerical()
        request.abi_version = solve.abi_version
        request.struct_size = C.sizeof(request)
        request.schema_version = 2
        request.full_cmg = 1
        request.controls_count = len(controls)
        request.threads = solve.threads
        for name, _ in SolveV4._fields_:
            setattr(request.point, name, getattr(solve, name))
        request.point.struct_size = C.sizeof(SolveV4)
        call(lib, "solve_numerical_interrupt_v2", handle, C.byref(request), None, None, 0)
        result = Result()
        call(lib, "result_v1", handle, C.byref(result), C.sizeof(result))
        error = NumericalResult()
        call(lib, "numerical_result_v1", handle, C.byref(error), C.sizeof(error))
        require(error.status in (2, 3), f"Revisar errores numéricos de fevc: {error.status}")
        result.numerical_mcse = Vector(*error.mcse)
        return result
    finally:
        call(lib, "release_v1", handle)
