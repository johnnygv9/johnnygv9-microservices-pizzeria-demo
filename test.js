let vorname = "Timo";
let nachname = "stefan";
var alter = 30;

//message = (`Hallo ich bin ${vorname} ${nachname} ich bin ${alter/2} jahre alt.`);

if (true) {
    let t = 20; //kann überschrieben werden
    var k = 20; //kann nicht überschrieben werden
}
//console.log(msg)


//schleife
const nummern = [1,2,3,4,5,6];
for (let i = 0; i < nummern.length; i++){
    //console.log(numbers[i]);
}

for (let nummer of nummern ){
    //console.log(number * 2)
}

function gruesse(name){
    //console.log(`Gruesse ${name}`)
}
gruesse("max");


//const func = (x,y) => x+y; //oder {return x+y};
//console.log(func(1,2))


const sum = (x,y, ...numbers) => { //rest-operator
    let result = x + y;
    for (let number of numbers){
        result += number;
    }
    return result;
}
//console.log(sum(1,2,3,4,5,6,7));

//spread operator
const ary = [11,22,33,44,55]
const ary2 = [10,20,30,40,50]

//console.log(...ary);

//const longarray = [...ary, ...ary2];
//console.log(longarray)

const person = {
    vname: "john",
    name: "doe",
};
const {vname,name} = person;
//console.log(vname,name);

const werte = [1,2,3,4,5,6,7,8]

const set = new Set(werte);

set.add(1);
set.add(2);
set.add(3);
set.add(4);
// es werden nur neue werte hinzugefügt
//console.log(set) //set.size

const map = new Map();
map.set("Name","John");
map.set("Alter",30);
map.delete("Alter")

//console.log(map.get("Alter"))
//console.log(map.entries())
//console.log(map.has("Name"))

//synchrone und asynchrone Verbindungen
const getData = () => {
    fetch("https://jsonplaceholder.typicode.com/todos").then((data) => {
     return data.json()
    }).then((data)=>{
        console.log(data);
    }).catch((er)=>{
        console.log(er);
    })
};

const getData2 = async () => {
    const response = await fetch("https://jsonplaceholder.typicode.com/todos")
    const data = await response.json();
    console.log(data);
}

//OOP
class Person{
    constructor(firstName, lastName, age) {
        console.log("Constructor aufgerufen!")
        this.firstName = firstName//bezieht sich auf objekt
        this.lastName = lastName;
        this.age = age;
    }
    greet(){
        console.log(`Ich bin ${this.firstName}`)
    }
}
const person1 = new Person("Max","Schmidt",32)
console.log(person1.firstName)
person1.greet()

//Vererbung
class Teacher extends Person {
    constructor(firstName, lastName, age, subject) {
        super(firstName, lastName, age); //ruft Attribute von Person() auf
        this.subject = subject;
    }
    greet(){
        console.log(`Ich bin ${this.firstName} und unterrichte ${this.subject}`)
    }
}

//teacher1 = new Teacher("Thomas","Labitzke",35,"Englisch")

import {baz} from "./module.js";
baz();