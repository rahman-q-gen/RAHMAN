// Optional Rust/wasm-bindgen alternative to the prebuilt portable CRC kernel.
// This source is NOT the module shipped in the standalone HTML.
use wasm_bindgen::prelude::*;
const fn table() -> [u32; 256] {
    let mut a=[0u32;256];
    let mut i=0;
    while i<256 {
        let mut c=i as u32;
        let mut j=0;
        while j<8 {c=if c&1==1 {(c>>1)^0xedb88320} else {c>>1};j+=1;}
        a[i]=c;i+=1;
    }
    a
}
const TABLE:[u32;256]=table();
#[wasm_bindgen]
pub fn crc_update(bytes:&[u8],previous_unfinalized_crc:u32)->u32 {
    let mut c=previous_unfinalized_crc;
    for &b in bytes {c=(c>>8)^TABLE[((c^b as u32)&255) as usize];}
    c
}
#[wasm_bindgen]
pub fn crc32(bytes:&[u8])->u32 { !crc_update(bytes, u32::MAX) }
#[cfg(test)]
mod tests {
    use super::*;
    #[test] fn known_vector(){assert_eq!(crc32(b"123456789"),0xcbf43926);}
    #[test] fn chunks(){assert_eq!(!crc_update(b"56789",crc_update(b"1234",u32::MAX)),0xcbf43926);}
}
