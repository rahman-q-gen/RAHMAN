(module
 (memory (export "memory") 34 34)
 ;; table: byte offsets 0..1023, initialized by JavaScript.
 (func (export "crc32") (param $p i32) (param $n i32) (param $seed i32) (result i32)
  (local $end i32) (local $c i32)
  (local.set $end (i32.add (local.get $p) (local.get $n)))
  (local.set $c (local.get $seed))
  (block $done
   (loop $loop
    (br_if $done (i32.ge_u (local.get $p) (local.get $end)))
    (local.set $c
     (i32.xor (i32.shr_u (local.get $c) (i32.const 8))
     (i32.load (i32.shl (i32.and (i32.xor (local.get $c) (i32.load8_u (local.get $p))) (i32.const 255)) (i32.const 2)))))
    (local.set $p (i32.add (local.get $p) (i32.const 1)))
    (br $loop)))
  (local.get $c))
 (func (export "equals") (param $a i32) (param $b i32) (param $n i32) (result i32)
  (block $tail
   (loop $eight
    (br_if $tail (i32.lt_u (local.get $n) (i32.const 8)))
    (if (i64.ne (i64.load align=1 (local.get $a)) (i64.load align=1 (local.get $b))) (then (return (i32.const 0))))
    (local.set $a (i32.add (local.get $a) (i32.const 8)))
    (local.set $b (i32.add (local.get $b) (i32.const 8)))
    (local.set $n (i32.sub (local.get $n) (i32.const 8)))
    (br $eight)))
  (block $done
   (loop $last
    (br_if $done (i32.eqz (local.get $n)))
    (if (i32.ne (i32.load8_u (local.get $a)) (i32.load8_u (local.get $b))) (then (return (i32.const 0))))
    (local.set $a (i32.add (local.get $a) (i32.const 1)))
    (local.set $b (i32.add (local.get $b) (i32.const 1)))
    (local.set $n (i32.sub (local.get $n) (i32.const 1)))
    (br $last)))
  (i32.const 1)))
