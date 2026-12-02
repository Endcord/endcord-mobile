# Vendored libraries

The installer builds with three libraries that are only published on Aliucord's maven (`maven.aliucord.com`): `com.aliucord:axml:1.0.1`, `com.aliucord:binary-resources:2.1.0` and `com.aliucord.libsu:core:6.0.0`. That maven has been down (Cloudflare 502) since late November 2026, so copies are kept here and `settings.gradle.kts` looks here before it.

The jar and aars are the ones Gradle had downloaded from Aliucord's maven, exported from next's Classic installer build (its `maven/installer-deps.txt` on builds-next). Gradle's cache keeps no `.pom` for them, so the poms here are written by hand: their packaging, and the libraries their classes use (Guava and androidx.collection for binary-resources, androidx.annotation for libsu), which the app already depends on at newer versions.

SHA-256:

```
7d5604409162702106b359932975845a47f6fef6d4c6cf0c6429b6d558f7a3c2  maven/com/aliucord/axml/1.0.1/axml-1.0.1.jar
cc9158a2a2c656824acdfe7461a92b3d57fb9dd948da0bdd1315e56957e4d49a  maven/com/aliucord/binary-resources/2.1.0/binary-resources-2.1.0.aar
93d7987075a3a399c63aadeec21f7a2b527b48da20c806aa8903113190937e58  maven/com/aliucord/libsu/core/6.0.0/core-6.0.0.aar
```
