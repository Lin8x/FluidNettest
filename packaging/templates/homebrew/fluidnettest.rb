cask "fluidnettest" do
  version "{{VERSION}}"
  sha256 "{{SHA256:FluidNettest-macOS.dmg}}"

  url "https://github.com/Lin8x/FluidNettest/releases/download/v#{version}/FluidNettest-macOS.dmg"
  name "FluidNettest"
  desc "Open-source network simulator and teaching lab"
  homepage "https://github.com/Lin8x/FluidNettest"

  livecheck do
    url :url
    strategy :github_latest
  end

  depends_on macos: ">= :catalina"

  app "FluidNettest.app"

  # The app isn't notarized by Apple yet, so macOS would refuse to open it. Installing it through this tap means you
  # chose to trust it, so the download's quarantine flag is removed. To check the download first, see
  # https://github.com/Lin8x/FluidNettest/blob/main/docs/verify.md
  postflight do
    system_command "/usr/bin/xattr", args: ["-dr", "com.apple.quarantine", "#{appdir}/FluidNettest.app"]
  end

  zap trash: [
    "~/Library/Application Support/io.github.lin8x.fluidnettest",
    "~/Library/Caches/io.github.lin8x.fluidnettest",
    "~/Library/Saved Application State/io.github.lin8x.fluidnettest.savedState",
    "~/Library/WebKit/io.github.lin8x.fluidnettest",
  ]
end
