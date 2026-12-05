import { createReadStream } from 'node:fs';
import { createInterface } from 'node:readline';
import { DatabaseSync } from 'node:sqlite';

const readStream = createReadStream(
    'data/access_log.json',
    { encoding: 'utf-8' }
);

const readLine = createInterface({
    input: readStream,
    crlfDelay: Infinity
});

const db = new DatabaseSync('data/db.sqlite');

db.exec(`
    CREATE TABLE IF NOT EXISTS access_logs (
        ip TEXT NOT NULL,
        username TEXT NOT NULL,
        first_name TEXT NOT NULL,
        last_name TEXT NOT NULL,
        email TEXT NOT NULL,
        location TEXT NOT NULL,
        job_area TEXT NOT NULL,
        company TEXT NOT NULL,
        job_title TEXT NOT NULL,
        id TEXT PRIMARY KEY,
        timestamp TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`
);

const insertStatement = db.prepare(`
    INSERT INTO access_logs (
        ip,
        username,
        first_name,
        last_name,
        email,
        location,
        job_area,
        company,
        job_title,
        id,
        timestamp
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);

function insertUser(user) {
    insertStatement.run(
        user.ip,
        user.username,
        user.first_name,
        user.last_name,
        user.email,
        user.location,
        user.job_area,
        user.company,
        user.job_title,
        user.id,
        user.timestamp
    );
}

let num = 0;

async function seedDb() {
    const START_LINE = '[';
    const END_LINE = ']';
    const END_OBJ = '}';
    const END_OBJ_WITH_COMMA = '},';

    let currObj = '';

    for await (let line of readLine) {
        line = line.trim();

        if (line === START_LINE || line === END_LINE) {
            continue;
        }

        currObj += line;
        
        if (line === END_OBJ || line === END_OBJ_WITH_COMMA) {
            if (line === END_OBJ_WITH_COMMA) {
                currObj = currObj.substring(0, currObj.length - 1);
            }

            const json = JSON.parse(currObj);

            if (json) {
                try {
                    insertUser(json);
                    console.log('Inserted ' + ++num);
                }
                catch (error) {
                    console.log(`Error ${error} on ${currObj}`);
                }
            }
            
            currObj = '';
        }
    }
}

await seedDb();

const logs = db.prepare('SELECT * FROM access_logs').all();
console.log(`DB Size: ${logs.length}`);