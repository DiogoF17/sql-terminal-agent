import { DatabaseSync } from 'node:sqlite';
import { createInterface } from 'node:readline';
import { generateText, Output } from 'ai';
import { google } from '@ai-sdk/google';
import { z } from 'zod';

const db = new DatabaseSync('data/db.sqlite');

const readLine = createInterface({
    input: process.stdin,
    output: process.stdout,
    terminal: true,
    signal: undefined
});

const GENERAL_CONTEXT = `
        I want u to generate a sql prompt to make to a db.
        The schema of the db is this one:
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
        )
        The prompt u generate should in no circunstance change the db in anyway.
        This prompt should one be able to make SELECT queries. And nothing but that.
        If for some reason u can not infer a valid select query form the user
        input just create a dummy sql command like this one:
        SELECT 'input a valid search for the db'.
        Once again, no changes to the db are allowed only select queries.
    `;

function outputInterpretation(interpretation) {
    console.log(`Model interpretation: ${interpretation}`);
}

async function askModelInterpretation(userSearch, result) {
    const { text } = await generateText({
        model: google('gemini-3.8-flash'),
        prompt:
            GENERAL_CONTEXT
            + `Make your interpretation for the following search: ${userSearch};
            that provided the following result: ${JSON.stringify(result)}`
    });

    return text;
}

function searchDb(query) {
    try {
        return db.prepare(query).get();
    }
    catch (error) {
        console.log(`Got error: ${error}`);
        return null;
    }
}

function askUserConfirmation(modelSearch) {
    return new Promise((resolve, reject) => {
        readLine.question(
            `Suggested search: ${modelSearch}\nDo you confirm (y/n)? `,
            (answer) => {
                answer = answer.trim().toLowerCase();

                if (answer !== 'y' && answer !== 'n') {
                    reject();
                    return;
                }

                resolve(answer === 'y');
            }
        )
    });
}

async function askModelSearch(userSearch) {
    const { output } = await generateText({
        model: google('gemini-3.8-flash'),
        output: Output.object({
            schema: z.object({
                query: z.string(),
                canQuery: z.boolean(),
                reason: z.string()
            }),
        }),
        prompt: GENERAL_CONTEXT + `This is the user input: ${userSearch}`
    });

    return output;
}

function askUserSearch() {
    return new Promise((resolve) => {
        readLine.question(
            'Ask search: ',
            (search) => {
                resolve(search);
            }
        )
    });
}

async function loop() {
    const userSearch = await askUserSearch();
    const modelSearch = await askModelSearch(userSearch);

    if (!modelSearch.canQuery) {
        console.log(modelSearch.reason);
        
        return;
    }

    while (true) {
        try {
            const confirmed = await askUserConfirmation(modelSearch.query);

            if (!confirmed) {
                return;
            }

            break;
        }
        catch (error)
        {
            console.log('Input a valid answer!\n');
        }
    }

    const result = searchDb(modelSearch.query);

    if (result === null) {
        return;
    }

    const interpretation = await askModelInterpretation(userSearch, result);
    outputInterpretation(interpretation);
}

async function start() {
    while (true) {
        await loop();
    }
}

function kill() {
    console.log(`\nKilling...`);

    readLine.close();
    db.close();

    process.exit(0);
}

readLine.on('SIGINT', () => {
  kill();
});

readLine.on('SIGTERM', () => {
  kill();
});

start();