# Build the pinned, security-patched CLI in its separate tooling module.
WAILS := $(CURDIR)/build/bin/wails
# Private evaluation bundles omit source maps and local Go source paths.
PRIVATE_BUILD_FLAGS := $(if $(filter 1,$(FOLDMARK_PRIVATE_PACKAGE)),-trimpath,)
# A tag must not change the bytes of an already-tested candidate from the same commit.
BUILD_REVISION := $(shell git rev-parse --short=12 HEAD 2>/dev/null || printf 'local')
BUILD_DIRTY := $(shell if [ -n "$$(git status --porcelain --untracked-files=normal 2>/dev/null)" ]; then printf '%s' '-dirty'; fi)

.PHONY: desktop-tools desktop-frontend desktop desktop-private desktop-smoke desktop-sandbox-spike

desktop-tools:
	mkdir -p build/bin
	go -C tools/wails build -mod=readonly -o "$(WAILS)" github.com/wailsapp/wails/v2/cmd/wails

# Wails executes Go for bindings before its frontend build; embed real assets first.
desktop-frontend:
	pnpm --dir frontend install --frozen-lockfile --ignore-scripts
	pnpm --dir frontend build

desktop: desktop-tools desktop-frontend
	CGO_CFLAGS="-mmacosx-version-min=26.7.1" CGO_LDFLAGS="-mmacosx-version-min=26.7.1 -framework UniformTypeIdentifiers" "$(WAILS)" build -s -m -nosyncgomod -nocolour $(PRIVATE_BUILD_FLAGS) -ldflags "-macos=26.7.1 -X github.com/olelbis/foldmark-public/internal/desktop.buildRevision=$(BUILD_REVISION)$(BUILD_DIRTY)"

desktop-private:
	FOLDMARK_PRIVATE_PACKAGE=1 $(MAKE) desktop

desktop-smoke: desktop
	./build/bin/Foldmark.app/Contents/MacOS/Foldmark -smoke

# Keep the experimental Store-like bundle separate from the normal development app.
desktop-sandbox-spike: desktop
	rm -rf build/sandbox/Foldmark-Sandbox.app
	mkdir -p build/sandbox
	ditto build/bin/Foldmark.app build/sandbox/Foldmark-Sandbox.app
	plutil -replace CFBundleIdentifier -string io.github.olelbis.foldmark.sandboxspike build/sandbox/Foldmark-Sandbox.app/Contents/Info.plist
	plutil -replace CFBundleName -string 'Foldmark Sandbox' build/sandbox/Foldmark-Sandbox.app/Contents/Info.plist
	codesign --force --deep --sign - --entitlements build/darwin/sandbox-spike.entitlements.plist build/sandbox/Foldmark-Sandbox.app
	codesign --verify --deep --strict build/sandbox/Foldmark-Sandbox.app
