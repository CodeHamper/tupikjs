//! Argon2id (RFC 9106) for `@tupik/password`, exported as plain `extern "C"`
//! functions so the `.wasm` needs no JS glue. The host owns salt generation,
//! PHC encoding and the constant-time comparison; this module only derives
//! the raw tag.

use argon2::{Algorithm, Argon2, AssociatedData, ParamsBuilder, Version};
use std::alloc::{alloc as raw_alloc, dealloc as raw_dealloc, Layout};
use std::slice;

/// Status codes returned by `argon2id_hash` (mirrored in `src/wasm.ts`).
const OK: i32 = 0;
const ERR_PARAMS: i32 = 1;
const ERR_HASH: i32 = 2;

/// Allocates `len` bytes (alignment 1) for the host to write inputs into.
#[no_mangle]
pub extern "C" fn alloc(len: usize) -> *mut u8 {
    if len == 0 {
        return std::ptr::null_mut();
    }
    match Layout::from_size_align(len, 1) {
        // SAFETY: `layout` has a non-zero size.
        Ok(layout) => unsafe { raw_alloc(layout) },
        Err(_) => std::ptr::null_mut(),
    }
}

/// Frees a buffer returned by `alloc` with the same `len`.
#[no_mangle]
pub extern "C" fn dealloc(ptr: *mut u8, len: usize) {
    if ptr.is_null() || len == 0 {
        return;
    }
    if let Ok(layout) = Layout::from_size_align(len, 1) {
        // SAFETY: `ptr` came from `alloc(len)`, which used this same layout.
        unsafe { raw_dealloc(ptr, layout) }
    }
}

/// Builds a slice from a host pointer; `(null, 0)` is the empty slice.
///
/// # Safety
/// `ptr` must point to `len` readable bytes in linear memory.
unsafe fn bytes<'a>(ptr: *const u8, len: usize) -> &'a [u8] {
    if len == 0 {
        &[]
    } else {
        slice::from_raw_parts(ptr, len)
    }
}

/// Argon2id v1.3: writes `out_len` tag bytes at `out_ptr`. `secret` (pepper)
/// and `ad` (associated data) may be empty.
///
/// # Safety
/// Every `(ptr, len)` pair must describe a valid buffer from `alloc`.
#[no_mangle]
#[allow(clippy::too_many_arguments)]
pub unsafe extern "C" fn argon2id_hash(
    pwd_ptr: *const u8,
    pwd_len: usize,
    salt_ptr: *const u8,
    salt_len: usize,
    secret_ptr: *const u8,
    secret_len: usize,
    ad_ptr: *const u8,
    ad_len: usize,
    m_cost: u32,
    t_cost: u32,
    p_cost: u32,
    out_ptr: *mut u8,
    out_len: usize,
) -> i32 {
    let mut builder = ParamsBuilder::new();
    builder.m_cost(m_cost).t_cost(t_cost).p_cost(p_cost).output_len(out_len);
    if ad_len > 0 {
        match AssociatedData::new(bytes(ad_ptr, ad_len)) {
            Ok(ad) => {
                builder.data(ad);
            }
            Err(_) => return ERR_PARAMS,
        }
    }
    let params = match builder.build() {
        Ok(params) => params,
        Err(_) => return ERR_PARAMS,
    };
    let secret = bytes(secret_ptr, secret_len);
    let argon = if secret.is_empty() {
        Argon2::new(Algorithm::Argon2id, Version::V0x13, params)
    } else {
        match Argon2::new_with_secret(secret, Algorithm::Argon2id, Version::V0x13, params) {
            Ok(argon) => argon,
            Err(_) => return ERR_PARAMS,
        }
    };
    if out_len == 0 {
        return ERR_PARAMS;
    }
    let out = slice::from_raw_parts_mut(out_ptr, out_len);
    match argon.hash_password_into(bytes(pwd_ptr, pwd_len), bytes(salt_ptr, salt_len), out) {
        Ok(()) => OK,
        Err(_) => ERR_HASH,
    }
}
