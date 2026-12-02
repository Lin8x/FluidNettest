# Shortcuts for scripts/fnt.mjs. Run `make help` for the full list.
.PHONY: help install dev app check test size bundle docker docker-stop clean doctor release

help:            ; @node scripts/fnt.mjs help
install:         ; npm ci
doctor:          ; @node scripts/fnt.mjs doctor
dev:             ; @node scripts/fnt.mjs dev
app:             ; @node scripts/fnt.mjs app
check:           ; @node scripts/fnt.mjs check
test:            ; @node scripts/fnt.mjs test
size:            ; @node scripts/fnt.mjs size
bundle:          ; @node scripts/fnt.mjs bundle
docker:          ; @node scripts/fnt.mjs docker run
docker-stop:     ; @node scripts/fnt.mjs docker stop
clean:           ; @node scripts/fnt.mjs clean
# make release V=patch   (or V=1.2.3)
release:         ; @node scripts/fnt.mjs release $(V)
