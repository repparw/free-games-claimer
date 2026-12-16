{ lib, buildNpmPackage }:
buildNpmPackage {
  pname = "free-games-claimer";
  version = (lib.importJSON ./package.json).version;
  src = ./.;
  npmDepsHash = "sha256-6Xy+owWdgI201iyieg1zEdsfKaHPWosv3tGTDhFFpH4=";
  dontNpmBuild = true;

  doCheck = true;
  checkPhase = ''
    runHook preCheck
    node --test test/fleet.test.js
    runHook postCheck
  '';

  doInstallCheck = true;
  installCheckPhase = ''
    runHook preInstallCheck
    for store in epic-games gog; do
      node --check "$out/lib/node_modules/free-games-claimer/$store.js"
    done
    runHook postInstallCheck
  '';

  meta = {
    description = "Automatically claims free games on the Epic Games Store and GOG";
    homepage = "https://github.com/repparw/free-games-claimer";
    license = lib.licenses.agpl3Only;
  };
}
