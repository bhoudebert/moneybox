{
  description = "Moneybox: development shell (Rust API, PostgreSQL, Expo/Android)";

  inputs.nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";

  outputs =
    { nixpkgs, ... }:
    let
      system = "x86_64-linux";
      pkgs = import nixpkgs {
        inherit system;
        config = {
          allowUnfree = true;
          android_sdk.accept_license = true;
        };
      };

      # Versions follow React Native's catalog: node_modules/react-native/gradle/libs.versions.toml
      android = pkgs.androidenv.composeAndroidPackages {
        platformVersions = [
          "36"
          "37"
        ];
        buildToolsVersions = [
          "36.0.0"
          "37.0.0"
        ];
        ndkVersions = [ "27.1.12297006" ];
        cmakeVersions = [ "3.22.1" ];
        includeNDK = true;
        includeEmulator = false;
      };
      sdk = "${android.androidsdk}/libexec/android-sdk";

      rust = with pkgs; [
        rustc
        cargo
        clippy
        rustfmt
        rust-analyzer
        postgresql_17
      ];
      common = with pkgs; [
        git
        gh
        jq
        nodejs_24
        openspec
      ];
    in
    {
      devShells.${system} = {
        default = pkgs.mkShell {
          name = "moneybox";
          packages = common ++ rust ++ [
            pkgs.jdk17
            android.androidsdk
          ];

          ANDROID_HOME = sdk;
          ANDROID_SDK_ROOT = sdk;
          JAVA_HOME = "${pkgs.jdk17}";

          # Gradle downloads an aapt2 that cannot run on NixOS (dynamic linker); use the SDK's.
          GRADLE_OPTS = "-Dorg.gradle.project.android.aapt2FromMavenOverride=${sdk}/build-tools/37.0.0/aapt2";
        };

        # Without the Android SDK, for backend-only work.
        backend = pkgs.mkShell {
          name = "moneybox-backend";
          packages = common ++ rust;
        };
      };
    };
}
