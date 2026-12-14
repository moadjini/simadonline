#!/bin/bash
set -eu
mkdir -p dist/server dist/.openai
cp .openai/hosting.json dist/.openai/
node scripts/pack.mjs
