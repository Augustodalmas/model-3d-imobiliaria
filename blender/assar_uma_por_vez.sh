#!/bin/sh
# Assa uma peça por processo do Blender (menos RAM acumulada); para quando o export final terminar.
# Antes de cada peça espera ter pelo menos 5 GB de RAM livre.
cd "$(dirname "$0")"
B="C:/Program Files (x86)/Steam/steamapps/common/Blender/blender.exe"
livre() { powershell -NoProfile -Command "[int]((Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory/1024)" | tr -d '\r'; }
while :; do
  while [ "$(livre)" -lt 5000 ]; do echo "aguardando RAM livre ($(livre) MB)" >> assar.log; sleep 60; done
  "$B" -b -P assar_casa.py -- --amostras 192 --continuar --limite 1 "$@" >> assar.log 2>&1
  c=$?
  [ $c -eq 3 ] && { sleep 5; continue; }
  echo "fim, codigo $c" >> assar.log; exit $c
done
