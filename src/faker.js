import { createWriteStream } from 'node:fs';
import { faker } from '@faker-js/faker';

const writer = createWriteStream('data/access_log.json');

const numUsersToFake =
    process.argv.length >= 3
    ? parseInt(process.argv[2])
    : 100;

function fakeUser() {
    return {
        ip: faker.internet.ip(),
        username: faker.internet.username(),
        first_name: faker.person.firstName(),
        last_name: faker.person.lastName(),
        email: faker.internet.email(),
        location: faker.location.city(),
        job_area: faker.person.jobArea(),
        company: faker.company.name(),
        job_title: faker.person.jobTitle(),
        id: faker.string.uuid(),
        timestamp: faker.date.anytime()
    };
}

function fakeUsers(numUsersToFake) {
    writer.write("[");

    for (let i = 0; i < numUsersToFake; i++) {
        const user = fakeUser();
        writer.write((i === 0 ? '' : ',') + '\n' + JSON.stringify(user, null, 4));

        console.log(`Fake ${i + 1} user(s) of ${numUsersToFake}`);
    }

    writer.write('\n]');
}

fakeUsers(numUsersToFake);


