import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
const java = process.env.JAVA_HOME || [join(homedir(),'.local/opt/corretto-21'),'/usr/lib/jvm/java-21-openjdk-amd64'].find(path => existsSync(join(path,'bin/java')));
const sdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT || join(homedir(),'Android/Sdk');
if (!java || !existsSync(sdk)) { console.error('Install Java 21 and Android SDK, then set JAVA_HOME and ANDROID_HOME.'); process.exit(1); }
const result=spawnSync(process.platform==='win32'?'gradlew.bat':'./gradlew',['assembleDebug','--no-daemon'],{cwd:'android',stdio:'inherit',env:{...process.env,JAVA_HOME:java,ANDROID_HOME:sdk}});
if(result.error) console.error(result.error.message);
process.exit(result.status ?? 1);
