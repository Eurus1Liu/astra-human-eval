// Astra 评测紧凑结果码编解码器（共享于 index.html 与 admin.html）
// 将 30 组题目的左右随机顺序(swap)、问题1选择、问题2选择、单题耗时、评测者代号与时间戳压缩为 ~70 字符的单行结果码，含 CRC16 校验。
(function (global) {
  "use strict";

  var EPOCH_2026 = Math.floor(Date.UTC(2026, 0, 1, 0, 0, 0) / 1000);
  var PREFIX = "ASTRA1-";

  function crc16(bytes) {
    var crc = 0xffff;
    for (var i = 0; i < bytes.length; i++) {
      crc ^= bytes[i] << 8;
      for (var j = 0; j < 8; j++) {
        if (crc & 0x8000) {
          crc = ((crc << 1) ^ 0x1021) & 0xffff;
        } else {
          crc = (crc << 1) & 0xffff;
        }
      }
    }
    return crc & 0xffff;
  }

  function toBase64Url(uint8) {
    var bin = "";
    for (var i = 0; i < uint8.length; i++) {
      bin += String.fromCharCode(uint8[i]);
    }
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  function fromBase64Url(str) {
    var b64 = str.replace(/-/g, "+").replace(/_/g, "/");
    while (b64.length % 4 !== 0) b64 += "=";
    var bin = atob(b64);
    var out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) {
      out[i] = bin.charCodeAt(i);
    }
    return out;
  }

  var SIDE_TO_INT = { left: 0, tie: 1, right: 2 };
  var INT_TO_SIDE = ["left", "tie", "right"];

  function encodeResultCode(session, questionsCount) {
    var count = questionsCount || 30;
    var raterName = (session.rater || "anonymous").trim().slice(0, 24);
    var nameBytes = new TextEncoder().encode(raterName);
    if (nameBytes.length > 48) {
      nameBytes = nameBytes.slice(0, 48);
    }

    var completedEpoch = Math.max(
      0,
      Math.floor((session.completedAtMs || Date.now()) / 1000) - EPOCH_2026
    );
    var totalSec = Math.min(
      65535,
      Math.max(0, Math.round((session.totalElapsedMs || 0) / 1000))
    );

    // Header: 1(ver) + 1(count) + 4(ts) + 2(dur) + 1(nameLen) + nameBytes + count(answers) + 2(crc)
    var payloadLen = 9 + nameBytes.length + count;
    var buf = new Uint8Array(payloadLen + 2);
    var p = 0;
    buf[p++] = 1; // version 1
    buf[p++] = count;
    buf[p++] = (completedEpoch >>> 24) & 0xff;
    buf[p++] = (completedEpoch >>> 16) & 0xff;
    buf[p++] = (completedEpoch >>> 8) & 0xff;
    buf[p++] = completedEpoch & 0xff;
    buf[p++] = (totalSec >>> 8) & 0xff;
    buf[p++] = totalSec & 0xff;
    buf[p++] = nameBytes.length;
    buf.set(nameBytes, p);
    p += nameBytes.length;

    for (var i = 1; i <= count; i++) {
      var ans = session.answers[i] || session.answers[String(i)];
      if (!ans || !(ans.q1 in SIDE_TO_INT) || !(ans.q2 in SIDE_TO_INT)) {
        throw new Error("第 " + i + " 题尚未完成作答");
      }
      var swapBit = session.swaps[i - 1] ? 1 : 0;
      var q1Int = SIDE_TO_INT[ans.q1];
      var q2Int = SIDE_TO_INT[ans.q2];
      var tBucket = Math.min(13, Math.max(0, Math.round((ans.elapsedMs || 0) / 2000)));
      // 14 * 18 = 252 <= 255
      buf[p++] = tBucket * 18 + swapBit * 9 + q1Int * 3 + q2Int;
    }

    var sum = crc16(buf.subarray(0, payloadLen));
    buf[p++] = (sum >>> 8) & 0xff;
    buf[p++] = sum & 0xff;

    return PREFIX + toBase64Url(buf);
  }

  function decodeResultCode(codeStr) {
    var clean = (codeStr || "").trim();
    if (!clean) throw new Error("结果码为空");
    if (clean.indexOf(PREFIX) !== 0) {
      throw new Error("结果码格式不正确（缺少 " + PREFIX + " 前缀）");
    }
    var raw = fromBase64Url(clean.slice(PREFIX.length));
    if (raw.length < 15) {
      throw new Error("结果码长度不完整");
    }
    var payloadLen = raw.length - 2;
    var expectedCrc = (raw[payloadLen] << 8) | raw[payloadLen + 1];
    var actualCrc = crc16(raw.subarray(0, payloadLen));
    if (expectedCrc !== actualCrc) {
      throw new Error("结果码校验失败（可能复制不完整或字符被修改）");
    }

    var p = 0;
    var ver = raw[p++];
    if (ver !== 1) {
      throw new Error("不支持的结果码版本: v" + ver);
    }
    var count = raw[p++];
    var tsOffset =
      ((raw[p] << 24) >>> 0) +
      ((raw[p + 1] << 16) >>> 0) +
      ((raw[p + 2] << 8) >>> 0) +
      (raw[p + 3] >>> 0);
    p += 4;
    var totalSec = (raw[p] << 8) | raw[p + 1];
    p += 2;
    var nameLen = raw[p++];
    if (9 + nameLen + count !== payloadLen) {
      throw new Error("结果码内部长度不匹配");
    }
    var rater = new TextDecoder().decode(raw.subarray(p, p + nameLen));
    p += nameLen;

    var swaps = [];
    var answers = {};
    for (var i = 1; i <= count; i++) {
      var val = raw[p++];
      if (val >= 252) throw new Error("第 " + i + " 题编码值越界");
      var tBucket = Math.floor(val / 18);
      var rem = val % 18;
      var swapBit = Math.floor(rem / 9);
      var rem2 = rem % 9;
      var q1Int = Math.floor(rem2 / 3);
      var q2Int = rem2 % 3;
      swaps.push(swapBit);
      answers[i] = {
        q1: INT_TO_SIDE[q1Int],
        q2: INT_TO_SIDE[q2Int],
        elapsedMs: tBucket * 2000
      };
    }

    var completedAtMs = (EPOCH_2026 + tsOffset) * 1000;
    return {
      version: 1,
      source: "code",
      code: clean,
      rater: rater || "anonymous",
      completedAt: new Date(completedAtMs).toISOString(),
      completedAtMs: completedAtMs,
      totalElapsedMs: totalSec * 1000,
      swaps: swaps,
      answers: answers
    };
  }

  global.AstraCodec = {
    encodeResultCode: encodeResultCode,
    decodeResultCode: decodeResultCode
  };
})(window);
